/**
 * Game-related type definitions
 */

declare module "better-sse" {
  interface DefaultSessionState {
    userId: string;
  }
  
  interface DefaultChannelState {
    gameId: string;
  }
}

export type GameStatus = "before-game" | "playing" | "paused" | "after-game";

export interface GameState {
  gameId: string;
  moves: Move[];
  players: Player[];
  next: string | null;
  winner: string | null;
  status: GameStatus;
  [key: string]: any; // Allow additional properties for RedisJSON compatibility
}

export interface Player {
  playerId: string;
  character: string;
  [key: string]: any; // Allow additional properties for RedisJSON compatibility
}

export interface Move {
  moveId: string;
  playerId: string;
  character: string;
  next: string;
  cell: {
    r: number;
    c: number;
  };
  [key: string]: any; // Allow additional properties for RedisJSON compatibility
}
