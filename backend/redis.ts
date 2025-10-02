import { createClient } from "redis";

// const client = createClient();

// client.on("error", (err) => console.log("Redis Client Error", err));

// await client.connect();

// const foo = await client.json.set("games:123", "$", {
//   gameId: "123",
//   moves: [],
//   players: [],
//   next: null,
//   winner: null,
//   status: "before-game",
// });

// console.log(foo);

// const bar = await client.json.set("games:122", "$.bar", "baz");
// console.log(bar);

// // const game = await client.json.get('games:123');
// // console.log(typeof game);

// client.exists("games:123").then(console.log);
// client.exists("games:122").then(console.log);

// client.quit();

// ----

export type GameStatus = "before-game" | "playing" | "paused" | "after-game";

export interface GameState {
  gameId: string;
  moves: Move[];
  players: Player[];
  next: string | null;
  winner: string | null;
  status: GameStatus;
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

function sol(gameState: GameState, userId: string) {
  const [player1] = gameState.players;

  const newPlayerState: Player = {
    playerId: userId,
    character: player1?.character === "X" ? "O" : "X",
  };

  return newPlayerState;
}

console.log(
  sol(
    {
      players: [{ playerId: "1", character: "X" }],
      gameId: "123",
      moves: [],
      next: null,
      winner: null,
      status: "before-game",
    },
    "2"
  )
);

console.log(
  sol(
    {
      players: [],
      gameId: "123",
      moves: [],
      next: null,
      winner: null,
      status: "before-game",
    },
    "2"
  )
);
