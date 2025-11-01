import { Channel } from "better-sse";
import { GameStateService } from "./gameStateService.js";
import { Player } from "../types/index.js";

/**
 * Interface for lobby game information
 */
export interface LobbyGame {
  gameId: string;
  players: Player[];
  status: "before-game" | "playing" | "paused" | "after-game";
  movesCount: number;
  sessionCount: number;
}

/**
 * Interface for lobby response
 */
export interface LobbyData {
  waitingGames: LobbyGame[];
  unfinishedGames: LobbyGame[];
}

/**
 * Parameters required for lobby service operations
 */
export interface LobbyServiceParams {
  userId: string;
  gameStateService: GameStateService;
}

/**
 * Service class for managing lobby data
 * Provides methods to retrieve waiting and unfinished games for authenticated users
 */
export class LobbyService {
  /**
   * Get lobby data for a specific user
   * Returns all waiting games and unfinished games where the user is a player
   * 
   * @param params - The parameters needed for lobby data retrieval
   * @returns Promise containing all waiting games and user's unfinished games
   */
  async getUserLobbyData(params: LobbyServiceParams): Promise<LobbyData> {
    const { userId, gameStateService } = params;

    try {
      // Validate input parameters
      if (!userId || typeof userId !== "string" || userId.trim() === "") {
        throw new Error("Invalid userId: must be a non-empty string");
      }

      if (!gameStateService) {
        throw new Error("GameStateService is required");
      }

      console.log(`Getting lobby data for user: ${userId}`);

      // Get all waiting games (not filtered by user)
      const waitingGames = await this.getAllWaitingGames(gameStateService);
      
      // Get unfinished games where user is a player
      const unfinishedGames = [] as LobbyGame[]; //this.getUnfinishedGamesForUser(userId, gameStateService);

      console.log(`Found ${waitingGames.length} waiting games (all) and ${unfinishedGames.length} unfinished games for user ${userId}`);

      return {
        waitingGames,
        unfinishedGames,
      };
    } catch (error) {
      console.error(`Error getting lobby data for user ${userId}:`, error);
      throw error;
    }
  }


  /**
   * Get unfinished games where the user is a player
   * 
   * @param userId - The user ID to filter by
   * @param gameStateService - The game state service instance
   * @returns Array of unfinished games
   */
  // private getUnfinishedGamesForUser(userId: string, gameStateService: GameStateService): LobbyGame[] {
  //   const unfinishedGameChannels = gameStateService.getPlayersToUnfinishedGameChannels();
    
  //   // Create a map to deduplicate games by gameId
  //   const gameMap = new Map<string, LobbyGame>();
    
  //   Array.from(unfinishedGameChannels.values())
  //     .filter(channel => {
  //       // Check if user is a player in this game
  //       return channel.state.players.some((player: Player) => player.playerId === userId);
  //     })
  //     .forEach(channel => {
  //       // Only add if we haven't seen this game ID before
  //       if (!gameMap.has(channel.state.gameId)) {
  //         gameMap.set(channel.state.gameId, {
  //           gameId: channel.state.gameId,
  //           players: channel.state.players,
  //           status: channel.state.status,
  //           movesCount: channel.state.moves.length,
  //           sessionCount: channel.sessionCount,
  //         });
  //       }
  //     });
    
  //   return Array.from(gameMap.values());
  // }

  /**
   * Get all waiting games (for system status or admin purposes)
   * 
   * @param gameStateService - The game state service instance
   * @returns Array of all waiting games
   */
  async getAllWaitingGames(gameStateService: GameStateService): Promise<LobbyGame[]> {
    const waitingGamesStates = await gameStateService.getWaitingGamesStates();

    return waitingGamesStates.map(waitingGameState => ({
      gameId: waitingGameState.gameId,
      players: waitingGameState.players,
      status: waitingGameState.status,
      movesCount: waitingGameState.moves.length,
      sessionCount: 0 //gameState.sessionCount,
    }))
  }

  /**
   * Get all unfinished games (for system status or admin purposes)
   * 
   * @param gameStateService - The game state service instance
   * @returns Array of all unfinished games
   */
  getAllUnfinishedGames(gameStateService: GameStateService): LobbyGame[] {
    return [] as LobbyGame[];

    // const unfinishedGameChannels = gameStateService.getPlayersToUnfinishedGameChannels();
    
    // // Create a map to deduplicate games by gameId
    // const gameMap = new Map<string, LobbyGame>();
    
    // Array.from(unfinishedGameChannels.values())
    //   .forEach(channel => {
    //     // Only add if we haven't seen this game ID before
    //     if (!gameMap.has(channel.state.gameId)) {
    //       gameMap.set(channel.state.gameId, {
    //         gameId: channel.state.gameId,
    //         players: channel.state.players,
    //         status: channel.state.status,
    //         movesCount: channel.state.moves.length,
    //         sessionCount: channel.sessionCount,
    //       });
    //     }
    //   });
    
    // return Array.from(gameMap.values());
  }
}

// Export a singleton instance for the application
export const lobbyService = new LobbyService();
