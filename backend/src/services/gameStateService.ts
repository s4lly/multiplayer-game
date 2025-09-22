import { Session, Channel } from "better-sse";
import { DoublyLinkedList } from "@datastructures-js/linked-list";

/**
 * Service class for managing game state
 * Encapsulates all game state management logic following Express.js best practices
 */
export class GameStateService {
  private activePlayers: DoublyLinkedList<Session>;
  private waitingGames: DoublyLinkedList<Channel>;
  private playersToUnfinishedGameChannels: Map<string, Channel>;

  constructor() {
    this.activePlayers = new DoublyLinkedList<Session>();
    this.waitingGames = new DoublyLinkedList<Channel>();
    this.playersToUnfinishedGameChannels = new Map<string, Channel>();
  }

  /**
   * Get the active players list
   */
  getActivePlayers(): DoublyLinkedList<Session> {
    return this.activePlayers;
  }

  /**
   * Get the waiting games list
   */
  getWaitingGames(): DoublyLinkedList<Channel> {
    return this.waitingGames;
  }

  /**
   * Get the players to unfinished game channels map
   */
  getPlayersToUnfinishedGameChannels(): Map<string, Channel> {
    return this.playersToUnfinishedGameChannels;
  }

  /**
   * Add a session to active players
   */
  addActivePlayer(session: Session): any {
    return this.activePlayers.insertLast(session);
  }

  /**
   * Remove a session from active players
   */
  removeActivePlayer(sessionNode: any): void {
    this.activePlayers.remove(sessionNode);
  }

  /**
   * Add a game channel to waiting games
   */
  addWaitingGame(channel: Channel): void {
    this.waitingGames.insertLast(channel);
  }

  /**
   * Remove the first waiting game
   */
  removeFirstWaitingGame(): Channel | null {
    const node = this.waitingGames.removeFirst();
    return node ? node.getValue() : null;
  }

  /**
   * Remove a specific game from waiting games queue
   */
  removeWaitingGame(gameChannel: Channel): boolean {
    const waitingGamesArray = this.waitingGames.toArray();
    for (const node of waitingGamesArray) {
      if (node.getValue().state.gameId === gameChannel.state.gameId) {
        this.waitingGames.remove(node);
        return true;
      }
    }
    return false;
  }

  /**
   * Get count of waiting games
   */
  getWaitingGamesCount(): number {
    return this.waitingGames.count();
  }

  /**
   * Add a player to unfinished game channels
   */
  addPlayerToUnfinishedGame(playerId: string, channel: Channel): void {
    this.playersToUnfinishedGameChannels.set(playerId, channel);
  }

  /**
   * Remove a player from unfinished game channels
   */
  removePlayerFromUnfinishedGame(playerId: string): void {
    this.playersToUnfinishedGameChannels.delete(playerId);
  }

  /**
   * Check if a player has an unfinished game
   */
  hasUnfinishedGame(playerId: string): boolean {
    return this.playersToUnfinishedGameChannels.has(playerId);
  }

  /**
   * Get the game channel for a player
   */
  getGameChannelForPlayer(playerId: string): Channel | undefined {
    return this.playersToUnfinishedGameChannels.get(playerId);
  }

  /**
   * Get the game channel by game ID
   * Searches through both waiting games and unfinished game channels
   */
  getGameChannelByGameId(gameId: string): Channel | undefined {
    // First check in waiting games
    const waitingGamesArray = this.waitingGames.toArray();
    for (const node of waitingGamesArray) {
      if (node.getValue().state.gameId === gameId) {
        return node.getValue();
      }
    }

    // Then check in unfinished game channels
    for (const channel of this.playersToUnfinishedGameChannels.values()) {
      if (channel.state.gameId === gameId) {
        return channel;
      }
    }

    return undefined;
  }

  /**
   * Get system status including all game state information
   */
  getSystemStatus() {
    const result: any = {};

    // Active players information
    result.activePlayersCount = this.activePlayers.count();
    result.activePlayers = this.activePlayers.toArray().map((node) => ({
      userId: node.getValue().state.userId,
      isConnected: node.getValue().isConnected,
    }));

    // Waiting games information
    result.waitingGamesCount = this.waitingGames.count();
    result.waitingGames = this.waitingGames.toArray().map((node) => ({
      gameId: node.getValue().state.gameId,
      sessionCount: node.getValue().sessionCount,
      players: node.getValue().state.players,
      next: node.getValue().state.next,
      status: node.getValue().state.status,
      moves: node.getValue().state.moves,
    }));

    // Unfinished games information
    result.playersToUnfinishedGameChannels = {};
    Array.from(
      this.playersToUnfinishedGameChannels.values() as IterableIterator<Channel>
    ).forEach((channel) => {
      result.playersToUnfinishedGameChannels[channel.state.gameId] ??= {
        gameId: channel.state.gameId,
        sessionCount: channel.sessionCount,
        players: channel.state.players,
        next: channel.state.next,
        status: channel.state.status,
        moves: channel.state.moves,
      };
    });

    return result;
  }

  /**
   * Clean up finished games from playersToUnfinishedGameChannels
   */
  cleanupFinishedGame(playerIds: string[]): void {
    playerIds.forEach(playerId => {
      this.playersToUnfinishedGameChannels.delete(playerId);
    });
  }
}

// Export a singleton instance for the application
export const gameStateService = new GameStateService();
