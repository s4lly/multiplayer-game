import { z } from "zod";

export const PlayerSchema = z.object({
  playerId: z.string().min(1, "Player ID is required"),
  character: z.string().min(1, "Character is required"),
});

export const LobbyGameSchema = z.object({
  gameId: z.string().min(1, "Game ID is required"),
  players: z.array(PlayerSchema),
  status: z.enum(["before-game", "playing", "paused", "after-game"]),
  movesCount: z.number().int().min(0, "Moves count must be non-negative"),
  sessionCount: z.number().int().min(0, "Session count must be non-negative"),
});

export const LobbyDataSchema = z.object({
  waitingGames: z.array(LobbyGameSchema),
  unfinishedGames: z.array(LobbyGameSchema),
});

export const LobbyResponseSchema = z.object({
  success: z.boolean(),
  data: LobbyDataSchema,
});

export type Player = z.infer<typeof PlayerSchema>;
export type LobbyGame = z.infer<typeof LobbyGameSchema>;
export type LobbyData = z.infer<typeof LobbyDataSchema>;
export type LobbyResponse = z.infer<typeof LobbyResponseSchema>;

export async function parseLobbyResponseFromAPI(
  res: Response
): Promise<{ success: true; data: LobbyData } | { success: false; error: string }> {
  try {
    const rawData = await res.json();
    const result = LobbyResponseSchema.safeParse(rawData);

    if (result.success) {
      return { success: true, data: result.data.data };
    } else {
      const errorMessage = result.error.issues
        .map((err) => `${err.path.join(".")}: ${err.message}`)
        .join(", ");
      return { success: false, error: `Invalid lobby data: ${errorMessage}` };
    }
  } catch (error) {
    let errorMessage: string;

    if (error instanceof SyntaxError) {
      errorMessage = `Invalid JSON: ${error.message}`;
    } else if (error instanceof Error) {
      errorMessage = error.message;
    } else {
      errorMessage = "Unknown parsing error";
    }

    return { success: false, error: errorMessage };
  }
}
