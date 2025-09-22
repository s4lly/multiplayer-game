/**
 * Game-related type definitions
 */

declare module "better-sse" {
  interface DefaultSessionState {
    userId: string;
  }
  
  interface DefaultChannelState {
    gameId: string;
    moves: Move[];
    players: Player[];
    next: string | null;
    winner: string | null;
    status: "before-game" | "playing" | "paused" | "after-game";
  }
}

export interface Player {
  playerId: string;
  character: string;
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
}
