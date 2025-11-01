import { Session, Channel, createChannel } from "better-sse";
import { DoublyLinkedList } from "@datastructures-js/linked-list";
import { GameState, Player, GameStatus, Move } from "@/types";
import { v4 as uuidv4 } from "uuid";
import { createClient, RedisJSON } from "redis";
import { redisClient } from "@/config/redis";
import {
  setupSessionDisconnectedEventHandlers,
  setupSessionRegisteredEventHandlers,
} from "@/utils/channelUtils";

export class GameAlreadyExistsError extends Error {}
export class GameStateNotFoundError extends Error {}

/**
 * Service class for managing game state
 * Encapsulates all game state management logic following Express.js best practices
 */
export class GameStateService {
  // private playersToUnfinishedGameChannels: Map<string, Channel>;

  private activePlayers: DoublyLinkedList<Session>;
  private liveGamesById: Map<string, Channel>;

  /*

players:
not really using active players

games:
waiting games meant to be games created by user and waiting for one more player
players to unfinished games meant to track by player id a game which has started and is not finished

*/

  constructor() {
    // this.playersToUnfinishedGameChannels = new Map<string, Channel>();

    this.activePlayers = new DoublyLinkedList<Session>();
    this.liveGamesById = new Map<string, Channel>();
  }

  // ----

  async createNewGameState(): Promise<string> {
    const newGameId = uuidv4();

    await redisClient.connect();
    const client = redisClient.getClient();

    if (await client.exists(`games:${newGameId}`)) {
      throw new GameAlreadyExistsError(`Game ${newGameId} already exists`);
    }

    const newGameState: GameState = {
      gameId: newGameId,
      moves: [],
      players: [],
      next: null,
      winner: null,
      status: "before-game" as const,
    };

    await client.json.set(`games:${newGameId}`, "$", newGameState);

    return newGameId;
  }

  async getGameState(gameId: string): Promise<GameState> {
    await redisClient.connect();
    const client = redisClient.getClient();

    const gameState = await client.json.get(`games:${gameId}`);

    if (!gameState) {
      throw new GameStateNotFoundError(
        `Game state for game ${gameId} not found`
      );
    }

    return gameState as unknown as GameState;
  }

  async getGameStatesByGameIds(gameIds: string[]): Promise<Array<GameState>> {
    if (!gameIds?.length) {
      return [];
    }

    await redisClient.connect();
    const client = redisClient.getClient();

    const tagQuery = gameIds.map((id) => id.replace(/-/g, "\\-")).join("|");
    const gameStates = await client.ft.search(
      "idx:games",
      `@gameId:{${tagQuery}}`
    );

    return gameStates.documents.map((doc) => doc.value as unknown as GameState);
  }

  async addPlayerStateToGameState(
    gameId: string,
    playerState: Player
  ): Promise<void> {
    await redisClient.connect();
    const client = redisClient.getClient();

    await client.json.arrAppend(`games:${gameId}`, "$.players", playerState);
  }

  // ----

  /**
   * Get the active players list
   */
  getActivePlayers(): DoublyLinkedList<Session> {
    return this.activePlayers;
  }

  /**
   * Get the waiting games list
   */
  async getWaitingGamesStates(): Promise<Array<GameState>> {
    await redisClient.connect();
    const client = redisClient.getClient();

    const waitingGames = await client.ft.search(
      "idx:games",
      `@status:{'before-game'}`
    );

    return waitingGames.documents.map(
      (doc) => doc.value as unknown as GameState
    );
  }

  /**
   * Get the players to unfinished game channels map
   */
  // getPlayersToUnfinishedGameChannels(): Map<string, Channel> {
  //   return this.playersToUnfinishedGameChannels;
  // }

  /**
   * Add a session to active players
   */
  addActivePlayer(session: Session): any {
    const sessionNode = this.activePlayers.insertLast(session);

    // Handle session disconnection
    session.on("disconnected", () => {
      console.log(`Player session disconnected: ${session.state.userId}`);
      this.removeActivePlayer(sessionNode);
    });

    return sessionNode;
  }

  /**
   * Remove a session from active players
   */
  removeActivePlayer(sessionNode: any): void {
    this.activePlayers.remove(sessionNode);
  }

  /**
   * Add a player to unfinished game channels
   */
  // addPlayerToUnfinishedGame(playerId: string, channel: Channel): void {
  //   this.playersToUnfinishedGameChannels.set(playerId, channel);
  // }

  /**
   * Remove a player from unfinished game channels
   */
  // removePlayerFromUnfinishedGame(playerId: string): void {
  //   this.playersToUnfinishedGameChannels.delete(playerId);
  // }

  /**
   * Check if a player has an unfinished game
   */
  // hasUnfinishedGame(playerId: string): boolean {
  //   return this.playersToUnfinishedGameChannels.has(playerId);
  // }

  /**
   * Get the game channel for a player
   */
  // getGameChannelForPlayer(playerId: string): Channel | undefined {
  //   return this.playersToUnfinishedGameChannels.get(playerId);
  // }

  async getGameChannelById(gameId: string): Promise<Channel> {
    // Throw error if game state does not exist
    await this.getGameState(gameId);

    let channel = this.liveGamesById.get(gameId);
    if (!channel) {
      channel = createChannel({ state: { gameId } });

      setupSessionRegisteredEventHandlers(channel, this);
      setupSessionDisconnectedEventHandlers(channel, this);

      this.liveGamesById.set(gameId, channel);

      // TODO: maybe move to game matching service setup game channel event handlers
      channel.on("session-disconnected", async () => {
        setTimeout(async () => {
          if (channel && channel.sessionCount === 0) {
            this.liveGamesById.delete(gameId);
          }
        }, 0);
      });
    }

    return channel;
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
    // result.waitingGamesCount = this.waitingGames.count();
    // result.waitingGames = this.waitingGames.toArray().map((node) => ({
    //   gameId: node.getValue().state.gameId,
    //   sessionCount: node.getValue().sessionCount,
    //   players: node.getValue().state.players,
    //   next: node.getValue().state.next,
    //   status: node.getValue().state.status,
    //   moves: node.getValue().state.moves,
    // }));

    // Unfinished games information
    // result.playersToUnfinishedGameChannels = {};
    // Array.from(
    //   this.playersToUnfinishedGameChannels.values() as IterableIterator<Channel>
    // ).forEach((channel) => {
    //   result.playersToUnfinishedGameChannels[channel.state.gameId] ??= {
    //     gameId: channel.state.gameId,
    //     sessionCount: channel.sessionCount,
    //     players: channel.state.players,
    //     next: channel.state.next,
    //     status: channel.state.status,
    //     moves: channel.state.moves,
    //   };
    // });

    result.liveGamesById = {};
    Array.from(this.liveGamesById.entries()).forEach(([id, channel]) => {
      result.liveGamesById[id] = { ...channel };
    });

    return result;
  }

  // ----

  // TODO: move to redis service

  async setGameStateStatus(gameId: string, status: GameStatus): Promise<void> {
    await redisClient.connect();
    const client = redisClient.getClient();

    await client.json.set(`games:${gameId}`, "$.status", status);
  }

  async setGameStateNext(gameId: string, next: string): Promise<void> {
    await redisClient.connect();
    const client = redisClient.getClient();

    await client.json.set(`games:${gameId}`, "$.next", next);
  }

  async appendGameStateMoves(gameId: string, move: Move): Promise<void> {
    await redisClient.connect();
    const client = redisClient.getClient();

    await client.json.arrAppend(`games:${gameId}`, "$.moves", move);
  }

  async setGameStateWinner(gameId: string, winner: string): Promise<void> {
    await redisClient.connect();
    const client = redisClient.getClient();

    await client.json.set(`games:${gameId}`, "$.winner", winner);
  }

  async shouldGameStart(gameId: string) {
    const gameState = await gameStateService.getGameState(gameId);
    const gameChannel = await this.getGameChannelById(gameId);

    return (
      gameChannel.sessionCount === 2 &&
      (gameState.status === "before-game" || gameState.status === "paused")
    );
  }

  async isGamePaused(gameId: string) {
    const gameState = await gameStateService.getGameState(gameId);
    const gameChannel = await this.getGameChannelById(gameId);

    return gameChannel.sessionCount === 1 && gameState.status === "paused";
  }
}

// Export a singleton instance for the application
export const gameStateService = new GameStateService();
