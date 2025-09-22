import { Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { createSession, Session } from "better-sse";
import { Move, RequestWithSession } from "../types/index.js";
import { getWinner } from "../utils/gameUtils.js";
import {
  findOrCreateGameChannel,
  retrieveExistingGame,
  createGame,
} from "../services/gameMatchingService.js";
import { gameStateService } from "../services/gameStateService.js";
import { getUserId, requireUserId } from "../utils/authUtils.js";

// Game state is now managed by GameStateService


/**
 * Get system status including active players, waiting games, and unfinished games
 */
export const getStatus = (req: RequestWithSession, res: Response) => {
  const result = gameStateService.getSystemStatus();
  res.json(result);
};


/**
 * Handle joining an existing game by gameId via Server-Sent Events
 * Follows Express.js best practices with path parameters and proper error handling
 *
 * Route: GET /api/games/:gameId/stream
 *
 * Path Parameters:
 * - gameId (string): The unique identifier of the game to join
 *
 * Query Parameters (optional):
 * - userId (string): User ID if not authenticated via session
 *
 * Returns:
 * - 200: Successfully joined game (SSE connection established)
 * - 400: Bad Request (invalid gameId or missing parameters)
 * - 401: Unauthorized (missing user authentication)
 * - 404: Game not found
 * - 409: Conflict (game full or already started)
 * - 500: Internal Server Error
 *
 * Example usage:
 * - GET /api/games/123e4567-e89b-12d3-a456-426614174000/stream
 * - GET /api/games/my-game-id/stream?userId=user123
 */
export const gameStream = async (
  req: RequestWithSession,
  res: Response
) => {
  try {
    const userId = await requireUserId(req);
    const { gameId } = req.params;

    if (!gameId) {
      res.status(400).json({ error: "Bad Request: Game ID is required" });
      return;
    }

    // Validate gameId format (basic validation)
    if (typeof gameId !== "string" || gameId.trim() === "") {
      res.status(400).json({ error: "Bad Request: Invalid game ID format" });
      return;
    }

    console.log(`User ${userId} attempting to join game ${gameId}`);

    // IMPORTANT: Validate game state BEFORE creating SSE session
    // to avoid "headers already sent" errors
    
    // Retrieve the existing game by gameId
    const gameChannel = await retrieveExistingGame({
      gameId,
      gameStateService,
    });

    if (!gameChannel) {
      res.status(404).json({
        error: "Game not found",
        gameId,
        message: "The requested game does not exist or is no longer available",
      });
      return;
    }

    // Check if the user is already a player in this game
    const userPlayerState = gameChannel.state.players.find(
      (player) => player.playerId === userId
    );

    if (!userPlayerState) {
      // Check if game is full (assuming max 2 players for tic-tac-toe)
      if (gameChannel.state.players.length >= 2) {
        res.status(409).json({
          error: "Game is full",
          gameId,
          message: "This game already has the maximum number of players",
        });
        return;
      }

      // Check if game has already started
      if (
        gameChannel.state.status === "playing" ||
        gameChannel.state.status === "after-game"
      ) {
        res.status(409).json({
          error: "Game has already started",
          gameId,
          status: gameChannel.state.status,
          message: "Cannot join a game that has already started",
        });
        return;
      }
    }

    // All validations passed - now safe to create SSE session
    // Create SSE session for the user
    const playerSession = await createSession(req, res, {
      state: { userId },
    });

    // Add session to active players
    const newSessionNode = gameStateService.addActivePlayer(playerSession);

    // Handle session disconnection
    playerSession.on("disconnected", () => {
      console.log(`Player session disconnected: ${userId}`);
      gameStateService.removeActivePlayer(newSessionNode);
    });

    // Add new player to the game if not already present
    if (!userPlayerState) {
      const newPlayerState = {
        playerId: userId,
        character: gameChannel.state.players[0]?.character === "X" ? "O" : "X",
      };
      gameChannel.state.players.push(newPlayerState);

      console.log(
        `User ${userId} added to game ${gameId} as ${newPlayerState.character}`
      );
    }

    // Get the final player state (either existing or newly added)
    const finalPlayerState = gameChannel.state.players.find(
      (player) => player.playerId === userId
    )!;

    // Check if game should start BEFORE registering session to avoid sending stale status
    const shouldStartGame =
      gameChannel.sessionCount === 1 &&
      (gameChannel.state.status === "before-game" ||
        gameChannel.state.status === "paused");

    if (shouldStartGame) {
      console.log(`Starting game ${gameId} with 2 players`);

      // Remove game from waiting games queue since it's starting
      gameStateService.removeWaitingGame(gameChannel);

      // Add all players to unfinished game channels
      for (const player of gameChannel.state.players) {
        gameStateService.addPlayerToUnfinishedGame(
          player.playerId,
          gameChannel
        );
      }

      gameChannel.state.status = "playing";
    }

    // Register session to game channel
    gameChannel.register(playerSession);

    playerSession.push(`Successfully joined game: ${gameChannel.state.gameId}`);

    // Broadcast start event if game just started
    if (shouldStartGame) {
      gameChannel.broadcast(
        {
          next: gameChannel.state.next,
          status: gameChannel.state.status,
        },
        "start"
      );
    }

    // Broadcast join event
    gameChannel.broadcast(
      {
        ...finalPlayerState,
        gameId: gameChannel.state.gameId,
        status: gameChannel.state.status,
      },
      "join"
    );

    console.log(`User ${userId} successfully joined game ${gameId}`);
  } catch (error) {
    console.error("Error in gameStream:", error);

    // Check if response headers have already been sent (SSE connection established)
    if (res.headersSent) {
      // Headers already sent - can't send JSON response
      // Log the error but don't attempt to send HTTP response
      console.error("Cannot send error response - headers already sent (SSE active)");
      return;
    }

    // Headers not sent yet - safe to send JSON error response
    if (error instanceof Error) {
      if (error.message.includes("Invalid gameId")) {
        res.status(400).json({
          error: "Bad Request",
          message: error.message,
        });
        return;
      }

      if (error.message.includes("GameStateService is required")) {
        res.status(500).json({
          error: "Internal Server Error",
          message: "Game service unavailable",
        });
        return;
      }
    }

    res.status(500).json({
      error: "Internal Server Error",
      message: "An unexpected error occurred while joining the game",
      details:
        process.env.NODE_ENV === "development"
          ? (error as Error).message
          : undefined,
    });
  }
};

/**
 * Handle creating a new game
 * Creates a new game channel and adds the calling user as the first player
 *
 * Route: POST /api/games
 *
 * Body Parameters:
 * - None (user ID obtained from session or query parameter)
 *
 * Query Parameters (optional):
 * - userId (string): User ID if not authenticated via session
 *
 * Returns:
 * - 200: Successfully created game with gameId
 * - 400: Bad Request (missing user ID)
 * - 401: Unauthorized (missing user authentication)
 * - 500: Internal Server Error
 *
 * Example usage:
 * - POST /api/games
 * - POST /api/games?userId=user123
 */
export const games = async (
  req: RequestWithSession,
  res: Response
) => {
  try {
    const userId = await requireUserId(req);

    console.log(`User ${userId} requesting to create a new game`);

    // Create the new game using the service
    const gameChannel = await createGame({
      userId,
      gameStateService,
    });

    // Create player state for the calling user (always gets "X" as first player)
    const playerState = {
      playerId: userId,
      character: "X",
    };

    // Add the player to the game channel state
    gameChannel.state.players.push(playerState);
    gameChannel.state.next = userId;

    console.log(`Successfully created game ${gameChannel.state.gameId} for user ${userId}`);

    // Return the new game ID in JSON response
    res.status(200).json({
      success: true,
      gameId: gameChannel.state.gameId,
      message: "Game created successfully",
      player: {
        playerId: userId,
        character: playerState.character,
      },
    });

  } catch (error) {
    console.error("Error in games:", error);

    // Handle different types of errors appropriately
    if (error instanceof Error) {
      if (error.message.includes("Invalid userId")) {
        res.status(400).json({
          error: "Bad Request",
          message: error.message,
        });
        return;
      }

      if (error.message.includes("GameStateService is required")) {
        res.status(500).json({
          error: "Internal Server Error",
          message: "Game service unavailable",
        });
        return;
      }
    }

    res.status(500).json({
      error: "Internal Server Error",
      message: "An unexpected error occurred while creating the game",
      details:
        process.env.NODE_ENV === "development"
          ? (error as Error).message
          : undefined,
    });
  }
};

/**
 * Handle game move requests
 * 
 * Route: POST /api/games/:gameId/moves
 * 
 * Path Parameters:
 * - gameId (string): The unique identifier of the game
 * 
 * Body Parameters:
 * - cell (object): The cell position { r: number, c: number }
 * 
 * Returns:
 * - 200: Move successfully made
 * - 400: Bad Request (missing gameId or invalid move)
 * - 401: Unauthorized (no user session)
 * - 403: Forbidden (not a player in this game)
 * - 404: Game not found
 * - 409: Conflict (not your turn or game not in playing state)
 * - 500: Internal Server Error
 */
export const gameMoves = (req: RequestWithSession, res: Response) => {
  // Authentication check
  if (!req.session.user) {
    res.status(401).json({ error: "No user session found" });
    return;
  }

  const { id } = req.session.user;
  const { gameId } = req.params;

  if (!gameId) {
    res.status(400).json({ error: "Game ID is required" });
    return;
  }

  // Get the specific game channel by gameId
  const gameChannel = gameStateService.getGameChannelByGameId(gameId);
  
  if (!gameChannel) {
    res.status(404).json({ error: "Game not found" });
    return;
  }

  // Check if user is a player in this game
  const player = gameChannel.state.players.find(
    (player) => player.playerId === id
  );

  if (!player) {
    res.status(403).json({ error: "You are not a player in this game" });
    return;
  }

  // Check if game is in playing state
  if (gameChannel.state.status !== "playing") {
    res.status(409).json({
      error: "Game not in playing state",
      currentStatus: gameChannel.state.status,
    });
    return;
  }

  const { next } = gameChannel.state;
  if (!next) {
    res.status(500).json({ error: "Game state error: no next player defined" });
    return;
  }

  // Check if it's the player's turn
  if (next !== id) {
    res.status(409).json({
      error: "Not your turn",
      currentPlayer: next,
      yourTurn: false,
    });
    return;
  }

  // Validate request body
  const { c, r } = req.body;

  if (typeof c !== "number" || typeof r !== "number") {
    res.status(400).json({
      error: "Invalid move coordinates",
      expected: "numbers",
      received: { c: typeof c, r: typeof r },
    });
    return;
  }

  // Validate board bounds (assuming 3x3 grid)
  if (c < 0 || c > 2 || r < 0 || r > 2) {
    res.status(400).json({
      error: "Move out of bounds",
      coordinates: { c, r },
      validRange: "0-2 for both c and r",
    });
    return;
  }

  // Check if cell is already occupied
  const existingMove = gameChannel.state.moves.find(
    (move) => move.cell.c === c && move.cell.r === r
  );

  if (existingMove) {
    res.status(409).json({
      error: "Cell already occupied",
      coordinates: { c, r },
      occupiedBy: existingMove.character,
    });
    return;
  }

  const newNext =
    next === gameChannel.state.players[0]?.playerId
      ? gameChannel.state.players[1]?.playerId
      : gameChannel.state.players[0]?.playerId;

  if (!newNext) {
    res
      .status(500)
      .json({ error: "Game state error: unable to determine next player" });
    return;
  }

  try {
    const move: Move = {
      moveId: uuidv4(),
      playerId: id,
      next: newNext,
      cell: { r, c },
      character: player.character,
    };

    console.log("Move:", move);
    console.log("User:", id);
    console.log("C:", c);
    console.log("R:", r);

    // Update game state
    gameChannel.state.moves.push(move);
    gameChannel.state.next = newNext;

    // Send HTTP response immediately
    res.status(200).json({
      success: true,
      moveId: move.moveId,
      nextPlayer: newNext,
      move: move,
    });

    // Then broadcast to SSE clients
    gameChannel.broadcast(move, "move");

    const winner = getWinner(gameChannel.state.moves);
    if (winner || gameChannel.state.moves.length === 9) {
      gameChannel.state.status = "after-game";
      gameChannel.state.winner = winner;

      gameChannel.broadcast(
        { winner, status: gameChannel.state.status },
        "end"
      );
    }
  } catch (error) {
    console.error("Error processing move:", error);
    res.status(500).json({
      error: "Internal server error while processing move",
      details:
        process.env.NODE_ENV === "development"
          ? (error as Error).message
          : undefined,
    });
  }
};

// Export the game state service for access by other modules if needed
export { gameStateService };
