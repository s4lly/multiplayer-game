import { v4 as uuidv4 } from "uuid";
import { createChannel, Channel } from "better-sse";
import { DoublyLinkedList } from "@datastructures-js/linked-list";
import { Player } from "../types/index.js";
import { GameStateService } from "./gameStateService.js";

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

    // Validate that the game is in a valid state for retrieval
    if (
      !gameChannel.state ||
      !gameChannel.state.players ||
      gameChannel.state.players.length === 0
    ) {
      throw new Error(`Game ${gameId} has invalid state: missing players`);
    }

    console.log(
      `Successfully retrieved game ${gameId} with ${gameChannel.state.players.length} players`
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

    // Create the game channel with empty initial state
    const gameChannel = createChannel({
      state: {
        gameId: uuidv4(),
        moves: [],
        players: [],
        next: null,
        winner: null,
        status: "before-game" as const,
      },
    });

    // Add the game to the waiting games queue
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

    await session.batch((buffer) => {
      // Send join events for existing players with current status
      for (const player of gameChannel.state.players) {
        if (player.playerId !== session.state.userId) {
          buffer.push(
            {
              ...player,
              gameId: gameChannel.state.gameId,
              status: gameChannel.state.status,
            },
            "join"
          );
        }
      }

      // Send all previous moves
      for (const move of gameChannel.state.moves) {
        buffer.push(move, "move");
      }

      // If game has ended, send end event
      if (gameChannel.state.winner) {
        buffer.push(
          {
            winner: gameChannel.state.winner,
            status: gameChannel.state.status,
          },
          "end"
        );
      }

      // If game is playing, send a start event to the new player
      if (gameChannel.state.status === "playing") {
        buffer.push(
          {
            next: gameChannel.state.next,
            status: gameChannel.state.status,
          },
          "start"
        );
      }
    });
  });

  gameChannel.on("session-disconnected", (session) => {
    console.log("game channel on session-disconnected");

    setTimeout(() => {
      console.log("session count:", gameChannel.sessionCount);
      console.log("active sessions:", gameChannel.activeSessions.length);

      // if 1 person remaining and game is before-game, means game has not started
      // should not get here, game should start immediately after two players join

      // if 1 person remaining and game is playing, second player has left
      // don't add to waiting games queue, only for before-game, should add to playersToUnfinishedGameChannels
      // will get added to playersToUnfinishedGameChannels when last player leaves, below condition
      if (
        gameChannel.sessionCount === 1 &&
        gameChannel.state.status === "playing"
      ) {
        const playerState = gameChannel.state.players.find(
          (player) => player.playerId === session.state.userId
        )!;

        gameChannel.state.status = "paused";

        gameChannel.broadcast(
          {
            ...playerState,
            gameId: gameChannel.state.gameId,
            status: gameChannel.state.status,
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
      if (
        gameChannel.sessionCount === 0 &&
        gameChannel.state.status === "after-game"
      ) {
        console.log(
          "erasing players from playersToUnfinishedGameChannels since game has ended"
        );

        gameStateService.cleanupFinishedGame(
          gameChannel.state.players.map((p) => p.playerId)
        );
      }
    }, 0);
  });
};

/**
 * Finds or creates an appropriate game channel for a player
 * Handles three scenarios:
 * 1. Player has an unfinished game - reconnect to it
 * 2. There are waiting games - join the first one
 * 3. No games available - create a new one
 *
 * @param params - The parameters needed for game matching
 * @returns Promise containing the game channel and player state
 */
export const findOrCreateGameChannel = async (
  params: GameMatchingParams
): Promise<GameMatchingResult> => {
  const { userId, gameStateService } = params;

  let gameChannel: Channel;
  let playerState: Player;

  if (gameStateService.hasUnfinishedGame(userId)) {
    // if unfinished game exists for user, use it
    console.log("using unfinished game");

    gameChannel = gameStateService.getGameChannelForPlayer(userId)!;

    // get current player state from existing game
    playerState = gameChannel.state.players.find(
      (player) => player.playerId === userId
    )!;
  } else if (gameStateService.getWaitingGamesCount() > 0) {
    // if game queue has games, use the first one
    console.log("using game from queue");

    gameChannel = gameStateService.removeFirstWaitingGame()!;

    // game queue should only have games that have not yet started
    // and, most importantly, only have one player.
    // so we don't need to add back to queue.

    // create state for current player
    playerState = { playerId: userId, character: "O" };
    gameChannel.state.players.push(playerState);
  } else {
    // if no unfinished game exists or game queue has no games, create a new one
    console.log("creating new game");

    playerState = { playerId: userId, character: "X" };
    gameChannel = createChannel({
      state: {
        gameId: uuidv4(),
        moves: [],
        players: [playerState],
        next: userId,
        winner: null,
        status: "before-game",
      },
    });
    gameStateService.addWaitingGame(gameChannel);

    gameChannel.on("session-registered", async (session) => {
      console.log("game channel on session-registered");
      console.log("session count:", gameChannel.sessionCount);

      await session.batch((buffer) => {
        // Send join events for existing players with current status
        for (const player of gameChannel.state.players) {
          if (player.playerId !== session.state.userId) {
            buffer.push(
              {
                ...player,
                gameId: gameChannel.state.gameId,
                status: gameChannel.state.status,
              },
              "join"
            );
          }
        }

        // Send all previous moves
        for (const move of gameChannel.state.moves) {
          buffer.push(move, "move");
        }

        // If game has ended, send end event
        if (gameChannel.state.winner) {
          buffer.push(
            {
              winner: gameChannel.state.winner,
              status: gameChannel.state.status,
            },
            "end"
          );
        }

        // If game is playing, send a start event to the new player
        if (gameChannel.state.status === "playing") {
          buffer.push(
            {
              next: gameChannel.state.next,
              status: gameChannel.state.status,
            },
            "start"
          );
        }
      });
    });

    gameChannel.on("session-disconnected", (session) => {
      console.log("game channel on session-disconnected");

      setTimeout(() => {
        console.log("session count:", gameChannel.sessionCount);
        console.log("active sessions:", gameChannel.activeSessions.length);

        // if 1 person remaining and game is before-game, means game has not started
        // should not get here, game should start immediately after two players join

        // if 1 person remaining and game is playing, second player has left
        // don't add to waiting games queue, only for before-game, should add to playersToUnfinishedGameChannels
        // will get added to playersToUnfinishedGameChannels when last player leaves, below condition
        if (
          gameChannel.sessionCount === 1 &&
          gameChannel.state.status === "playing"
        ) {
          const playerState = gameChannel.state.players.find(
            (player) => player.playerId === session.state.userId
          )!;

          gameChannel.state.status = "paused";

          gameChannel.broadcast(
            {
              ...playerState,
              gameId: gameChannel.state.gameId,
              status: gameChannel.state.status,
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
        if (
          gameChannel.sessionCount === 0 &&
          gameChannel.state.status === "after-game"
        ) {
          console.log(
            "erasing players from playersToUnfinishedGameChannels since game has ended"
          );

          gameStateService.cleanupFinishedGame(
            gameChannel.state.players.map((p) => p.playerId)
          );
        }
      }, 0);
    });
  }

  console.log("waiting games:", gameStateService.getWaitingGamesCount());

  return {
    gameChannel,
    playerState,
  };
};
