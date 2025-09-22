import { createFileRoute, useParams } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from "react";
import { parseMoveEventFromSSE, type MoveEvent } from "../schemas/move.schema";
import { parseJoinEventFromSSE } from "../schemas/join.schema";
import { parseStartEventFromSSE } from "../schemas/start.schema";
import { parseLeaveEventFromSSE } from "../schemas/leave.schema";
import { parseEndEventFromSSE } from "../schemas/end.schema";
import { useRequireAuth } from '../hooks/useAuth'

export const Route = createFileRoute('/game/$gameId')({
  component: GamePage,
})

type Player = {
  playerId: string;
  character: string;
};

type Game = {
  gameId: string;
  next: string | null;
  winner: string | null;
  status: "before-game" | "playing" | "paused" | "after-game";
};

type Board = (MoveEvent | null)[][];

function GamePage() {
  const { gameId } = useParams({ from: '/game/$gameId' });
  const [player, setPlayer] = useState<Player>();
  const [opponent, setOpponent] = useState<Player>();
  const [game, setGame] = useState<Game>();
  const [moves, setMoves] = useState<MoveEvent[]>([]);
  const { user, isLoading, error: authError, isAuthenticated } = useRequireAuth()

  const BASE_URL = "http://localhost:5001";

  const board = useMemo(() => {
    const board: Board = Array.from({ length: 3 }, () =>
      Array.from({ length: 3 }, () => null)
    );

    moves.forEach((move) => {
      board[move.cell.r][move.cell.c] = move;
    });

    return board;
  }, [moves]);

  useEffect(() => {
    if (!isAuthenticated || !user || !gameId) return;

    const sse = new EventSource(`${BASE_URL}/api/games/${gameId}/stream?userId=${user.id}`);

    const handleMessage = (event: MessageEvent) => {
      console.log("SSE message", event.data);
    };

    const handleJoin = (event: MessageEvent) => {
      const result = parseJoinEventFromSSE(event.data);

      if (result.success) {
        console.log("Join event:", result.data);

        setGame((prev) => {
          return {
            gameId: result.data.gameId,
            status: result.data.status,
            next: prev?.next ?? null,
            winner: prev?.winner ?? null,
          };
        });

        if (result.data.playerId === user?.id) {
          setPlayer({
            playerId: result.data.playerId,
            character: result.data.character,
          });
        } else {
          setOpponent({
            playerId: result.data.playerId,
            character: result.data.character,
          });
        }
      } else {
        console.error("Failed to parse join event data:", result.error);
      }
    };

    const handleLeave = (event: MessageEvent) => {
      const result = parseLeaveEventFromSSE(event.data);

      if (result.success) {
        console.log("Leave event:", result.data);

        setGame((prev) => {
          return {
            gameId: result.data.gameId,
            status: result.data.status,
            next: prev?.next ?? null,
            winner: prev?.winner ?? null,
          };
        });

        // Clear player state if the leaving player is the current user
        if (result.data.playerId === user?.id) {
          setPlayer(undefined);
        } else {
          setOpponent(undefined);
        }
      } else {
        console.error("Failed to parse leave event data:", result.error);
      }
    };

    const handleStart = (event: MessageEvent) => {
      const result = parseStartEventFromSSE(event.data);

      if (result.success) {
        console.log("Start event:", result.data);

        setGame((prev) =>
          prev
            ? { ...prev, next: result.data.next, status: result.data.status }
            : undefined
        );
      } else {
        console.error("Failed to parse start event data:", result.error);
      }
    };

    const handleMove = (event: MessageEvent) => {
      const result = parseMoveEventFromSSE(event.data);

      if (result.success) {
        setMoves((prev) => [...prev, result.data]);
        setGame((prev) =>
          prev ? { ...prev, next: result.data.next } : undefined
        );
      } else {
        console.error("Failed to parse move event data:", result.error);
      }
    };

    const handleEnd = (event: MessageEvent) => {
      const result = parseEndEventFromSSE(event.data);

      if (result.success) {
        console.log("End event:", result.data);

        setGame((prev) =>
          prev
            ? {
                ...prev,
                winner: result.data.winner,
                status: result.data.status,
              }
            : undefined
        );
      } else {
        console.error("Failed to parse end event data:", result.error);
      }
    };

    const handleError = (event: Event) => {
      console.error("SSE error", event);
    };

    const handleOpen = (event: Event) => {
      console.log("SSE connection opened", event);
    };

    sse.addEventListener("message", handleMessage);
    sse.addEventListener("join", handleJoin);
    sse.addEventListener("leave", handleLeave);
    sse.addEventListener("start", handleStart);
    sse.addEventListener("move", handleMove);
    sse.addEventListener("end", handleEnd);
    sse.addEventListener("error", handleError);
    sse.addEventListener("open", handleOpen);

    return () => {
      sse.removeEventListener("message", handleMessage);
      sse.removeEventListener("join", handleJoin);
      sse.removeEventListener("leave", handleLeave);
      sse.removeEventListener("start", handleStart);
      sse.removeEventListener("move", handleMove);
      sse.removeEventListener("end", handleEnd);
      sse.removeEventListener("error", handleError);
      sse.removeEventListener("open", handleOpen);

      sse.close();
    };
  }, [isAuthenticated, user, gameId]);

  const handleCellClick = (c: number, r: number) => {
    if (
      game?.status === "before-game" ||
      game?.status === "paused" ||
      game?.status === "after-game"
    ) {
      return;
    }

    fetch(`${BASE_URL}/api/games/${gameId}/moves`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ c, r }),
    });
  };

  // Show loading state while authentication is being determined
  if (isLoading) {
    return (
      <div className="p-4 max-w-md mx-auto">
        <div className="flex items-center justify-center">
          <div className="text-lg">Loading...</div>
        </div>
      </div>
    )
  }

  // Show error state if authentication failed
  if (authError) {
    return (
      <div className="p-4 max-w-md mx-auto">
        <div className="p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
          <p className="font-semibold">Authentication Error:</p>
          <p>{authError.message}</p>
        </div>
      </div>
    )
  }

  // Show authentication required message if not authenticated
  if (!isAuthenticated || !user) {
    return (
      <div className="p-4 max-w-md mx-auto">
        <div className="p-4 bg-yellow-100 border border-yellow-400 text-yellow-700 rounded-lg">
          <p className="font-semibold">Authentication Required</p>
          <p>Please wait while we authenticate you...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex flex-col items-center">
        <h1 className="text-2xl font-bold text-center">Game</h1>
        {game && <div>{game.gameId}</div>}
      </div>

      <div className="grid grid-cols-3 size-[300px] mx-auto gap-2">
        {Array.from({ length: 9 }, (_, i) => {
          const row = Math.floor(i / 3);
          const col = i % 3;

          const moveAtPosition = board[row][col];

          return (
            <button
              className="border rounded-md flex items-center justify-center aspect-square"
              key={i}
              onClick={() => handleCellClick(col, row)}
              disabled={
                game?.next !== user?.id ||
                moveAtPosition !== null ||
                game?.status === "before-game" ||
                game?.status === "paused" ||
                game?.status === "after-game"
              }
            >
              <div className="font-sans text-4xl font-bold">
                {moveAtPosition && moveAtPosition.character}
              </div>
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        {user && (
          <div className="flex justify-center">
            <h2 className="font-bold text-2xl">
              {user.name}
              {": "}
              <span className="">{player && player.character}</span>
            </h2>
          </div>
        )}

        {game && game.status === "after-game" && (
          <div className="flex justify-center">
            <h2 className="font-bold text-2xl">
              Game over: {game.winner ? "Winner: " + game.winner : "Draw"}
            </h2>
          </div>
        )}

        {game && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <h3 className="font-bold">Player</h3>
              <div>player: {player?.playerId}</div>
              <div>opponent: {opponent?.playerId}</div>
            </div>

            <div>
              <div>next: {game.next}</div>
              <div>status: {game.status}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
