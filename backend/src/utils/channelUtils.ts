import { GameStateService } from "@/services/gameStateService";
import { Channel } from "better-sse";

export const setupSessionRegisteredEventHandlers = (
  gameChannel: Channel,
  gameStateService: GameStateService
): void => {
  gameChannel.on("session-registered", async (session) => {
    console.log("# game channel on session-registered");
    console.log("-- session count (no setTimeout):", gameChannel.sessionCount);

    // ----

    const gameState = await gameStateService.getGameState(
      gameChannel.state.gameId
    );

    if (!gameState) {
      throw new Error(`Game ${gameChannel.state.gameId} not found`);
    }

    // ----

    await session.batch((buffer) => {
      // Send join events for existing players with current status
      console.log("-- sending join events to existing players");
      console.log("-- gameState: ", gameState);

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
      // if (gameState.status === "playing") {
      //   buffer.push(
      //     {
      //       next: gameState.next,
      //       status: gameState.status,
      //     },
      //     "start"
      //   );
      // }
    });
  });
};

export const setupSessionDisconnectedEventHandlers = (
  gameChannel: Channel,
  gameStateService: GameStateService
): void => {
  gameChannel.on("session-disconnected", async (session) => {
    console.log("# game channel on session-disconnected");

    setTimeout(async () => {
      console.log("-- session count:", gameChannel.sessionCount);

      const gameState = await gameStateService.getGameState(
        gameChannel.state.gameId
      );

      if (!gameState) {
        throw new Error(`Game ${gameChannel.state.gameId} not found`);
      }

      // ----

      // if 1 person remaining and game is before-game, means game has not started
      // should not get here, game should start immediately after two players join

      // if 1 person remaining and game is playing, second player has left
      if (gameChannel.sessionCount === 1 && gameState.status === "playing") {
        // find the player state for the user that left
        const playerState = gameState.players.find(
          (player) => player.playerId === session.state.userId
        );

        if (!playerState) {
          throw new Error(
            "Unexpected, session without association to game disconnected"
          );
        }

        // broadcast "game paused" for the rest of the players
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

      // if 0 person remaining and game is playing, means game has ended
      if (gameChannel.sessionCount === 0 && gameState.status === "after-game") {
      }
    }, 0);
  });
};
