import { v4 as uuidv4 } from "uuid";
import { createChannel, Channel } from "better-sse";
import { DoublyLinkedList } from "@datastructures-js/linked-list";
import { Player } from "../types/index.js";
import { GameStateService } from "./gameStateService.js";
import { createClient } from "redis";
import { redisClient } from "@/config/redis.js";

export class GameIsFullError extends Error {}
export class GameHasAlreadyStartedError extends Error {}

/**
 * Result of game matching operation
 */
export interface GameMatchingResult {
  gameChannel: Channel;
  playerState: Player;
}

/**
 * Parameters required for game matching
 */
export interface GameMatchingParams {
  userId: string;
  gameStateService: GameStateService;
}

/**
 * Parameters required for retrieving an existing game
 */
export interface RetrieveGameParams {
  gameId: string;
  gameStateService: GameStateService;
}

/**
 * Parameters required for creating a new game
 */
export interface CreateGameParams {
  userId: string;
  gameStateService: GameStateService;
}

/**
 * Result of game creation operation
 */
export type CreateGameResult = Channel;

export interface AddPlayerToGameParams {
  gameId: string;
  userId: string;
  gameStateService: GameStateService;
}

export const addPlayerToGame = async (
  params: AddPlayerToGameParams
): Promise<Player> => {
  const { gameId, userId, gameStateService } = params;

  if (!gameId || typeof gameId !== "string" || gameId.trim() === "") {
    throw new Error("Invalid gameId: must be a non-empty string");
  }

  if (!userId || typeof userId !== "string" || userId.trim() === "") {
    throw new Error("Invalid userId: must be a non-empty string");
  }

  if (!gameStateService) {
    throw new Error("GameStateService is required");
  }

  const gameState = await gameStateService.getGameState(gameId);

  if (!gameState) {
    throw new Error(`Game state for game ${gameId} not found`);
  }

  const potentialPlayerState = gameState.players.find(
    (player) => player.playerId === userId
  );

  if (!potentialPlayerState) {
    // Check if game is full (assuming max 2 players for tic-tac-toe)
    if (gameState.players.length >= 2) {
      throw new GameIsFullError(`Game ${gameId} is full`);
    }

    // Check if game has already started
    if (gameState.status === "playing" || gameState.status === "after-game") {
      throw new GameHasAlreadyStartedError(
        `Game ${gameId} has already started`
      );
    }

    const [player1] = gameState.players;

    const newPlayerState: Player = {
      playerId: userId,
      character: player1?.character === "X" ? "O" : "X",
    };

    gameStateService.addPlayerStateToGameState(gameId, newPlayerState);

    return newPlayerState;
  }

  return potentialPlayerState;
};

/**
 * Retrieves an existing unfinished game by game ID
 * Follows Express.js best practices with proper error handling
 *
 * @param params - The parameters needed for game retrieval
 * @returns Promise containing the game channel directly, or null if not found
 * @throws Error if game is not found or invalid state
 */
export const retrieveExistingGame = async (
  params: RetrieveGameParams
): Promise<Channel | null> => {
  const { gameId, gameStateService } = params;

  try {
    // Validate input parameters
    if (!gameId || typeof gameId !== "string" || gameId.trim() === "") {
      throw new Error("Invalid gameId: must be a non-empty string");
    }

    if (!gameStateService) {
      throw new Error("GameStateService is required");
    }

    console.log(`Retrieving existing game with ID: ${gameId}`);

    // Get the game channel by game ID
    const gameChannel = gameStateService.getGameChannelByGameId(gameId);

    if (!gameChannel) {
      console.log(`Game with ID ${gameId} not found`);
      return null;
    }

    const gameState = await gameStateService.getGameState(gameId);

    if (!gameState) {
      throw new Error(`Game state for game ${gameId} not found`);
    }

    // Validate that the game is in a valid state for retrieval
    if (!gameState || !gameState.players || gameState.players.length === 0) {
      throw new Error(
        `Game state for game ${gameId} has invalid state: missing players`
      );
    }

    console.log(
      `Successfully retrieved game ${gameId} with ${gameState.players.length} players`
    );

    return gameChannel;
  } catch (error) {
    console.error(`Error retrieving game ${gameId}:`, error);
    throw error;
  }
};

/**
 * Creates a new game channel with empty initial state
 * Sets up event handlers for session management and game state synchronization
 *
 * @param params - The parameters needed for game creation
 * @returns Promise containing the game channel
 */
export const createGame = async (
  params: CreateGameParams
): Promise<CreateGameResult> => {
  const { userId, gameStateService } = params;

  try {
    // Validate input parameters
    if (!userId || typeof userId !== "string" || userId.trim() === "") {
      throw new Error("Invalid userId: must be a non-empty string");
    }

    if (!gameStateService) {
      throw new Error("GameStateService is required");
    }

    console.log(`Creating new game for user: ${userId}`);

    const newGameId = await gameStateService.createNewGameState();

    // Create the game channel with empty initial state
    const gameChannel = createChannel({ state: { gameId: newGameId } });

    // Add the game to the waiting games queue
    // HERE replace with redis queue
    gameStateService.addWaitingGame(gameChannel);

    // Set up event handlers for the new game channel
    setupGameChannelEventHandlers(gameChannel, gameStateService);

    console.log(
      `Successfully created game ${gameChannel.state.gameId} for user ${userId}`
    );

    return gameChannel;
  } catch (error) {
    console.error(`Error creating game for user ${userId}:`, error);
    throw error;
  }
};

/**
 * Sets up event handlers for a game channel
 * Handles session registration, disconnection, and game state management
 *
 * @param gameChannel - The game channel to set up event handlers for
 * @param gameStateService - The game state service instance
 */
const setupGameChannelEventHandlers = (
  gameChannel: Channel,
  gameStateService: GameStateService
): void => {
  gameChannel.on("session-registered", async (session) => {
    console.log("game channel on session-registered");
    console.log("session count:", gameChannel.sessionCount);

    const gameState = await gameStateService.getGameState(
      gameChannel.state.gameId
    );

    if (!gameState) {
      throw new Error(`Game ${gameChannel.state.gameId} not found`);
    }

    await session.batch((buffer) => {
      // Send join events for existing players with current status
      for (const player of gameState.players) {
        if (player.playerId !== session.state.userId) {
          buffer.push(
            {
              ...player,
              gameId: gameChannel.state.gameId,
              status: gameState.status,
            },
            "join"
          );
        }
      }

      // Send all previous moves
      for (const move of gameState.moves) {
        buffer.push(move, "move");
      }

      // If game has ended, send end event
      if (gameState.winner) {
        buffer.push(
          {
            winner: gameState.winner,
            status: gameState.status,
          },
          "end"
        );
      }

      // If game is playing, send a start event to the new player
      if (gameState.status === "playing") {
        buffer.push(
          {
            next: gameState.next,
            status: gameState.status,
          },
          "start"
        );
      }
    });
  });

  gameChannel.on("session-disconnected", async (session) => {
    console.log("game channel on session-disconnected");

    setTimeout(async () => {
      console.log("session count:", gameChannel.sessionCount);
      console.log("active sessions:", gameChannel.activeSessions.length);

      const gameState = await gameStateService.getGameState(
        gameChannel.state.gameId
      );

      if (!gameState) {
        throw new Error(`Game ${gameChannel.state.gameId} not found`);
      }

      // if 1 person remaining and game is before-game, means game has not started
      // should not get here, game should start immediately after two players join

      // if 1 person remaining and game is playing, second player has left
      // don't add to waiting games queue, only for before-game, should add to playersToUnfinishedGameChannels
      // will get added to playersToUnfinishedGameChannels when last player leaves, below condition
      if (gameChannel.sessionCount === 1 && gameState.status === "playing") {
        const playerState = gameState.players.find(
          (player) => player.playerId === session.state.userId
        )!;

        const pausedStatus = "paused";
        await gameStateService.setGameStateStatus(
          gameChannel.state.gameId,
          pausedStatus
        );
        gameChannel.broadcast(
          {
            ...playerState,
            gameId: gameChannel.state.gameId,
            status: pausedStatus,
          },
          "leave"
        );
      }

      // if 0 person remaining and game is before-game, means game has not started
      // ok to leave in waiting games and should not add to playersToUnfinishedGameChannels, game hasn't started

      // if 0 person remaining and game is playing, means game has not ended
      // not in waiting games and should leave in playersToUnfinishedGameChannels, game hasn't ended

      // if 0 person remaining and game is playing, means game has ended
      // not in waiting games and should leave in playersToUnfinishedGameChannels, game has ended
      if (gameChannel.sessionCount === 0 && gameState.status === "after-game") {
        console.log(
          "erasing players from playersToUnfinishedGameChannels since game has ended"
        );

        gameStateService.cleanupFinishedGame(
          gameState.players.map((p) => p.playerId)
        );
      }
    }, 0);
  });
};
