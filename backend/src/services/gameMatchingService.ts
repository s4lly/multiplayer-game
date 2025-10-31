import { Channel } from "better-sse";
import { Player } from "@/types/index.js";
import { GameStateService } from "./gameStateService.js";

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

// TODO looks like we return existings player state as well, not just create new
// - consider throwing or renmaing function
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

    // NOTE: because this function is creating a new channel if one does not exists
    // the scenario where the channel was deleted when all players left exists
    // therefore when rejoining an in-progress game we have to make sure the
    // channel also has the handlers setup
    const gameChannel = await gameStateService.getGameChannelById(newGameId);

    console.log(
      `Successfully created game ${gameChannel.state.gameId} for user ${userId}`
    );

    return gameChannel;
  } catch (error) {
    console.error(`Error creating game for user ${userId}:`, error);
    throw error;
  }
};
