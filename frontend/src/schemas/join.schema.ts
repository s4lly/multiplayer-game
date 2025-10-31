import { z } from "zod";

export const JoinEventSchema = z.object({
  gameId: z.string(),
  // status: z.enum(["before-game", "playing", "paused", "after-game"]),
  playerId: z.string(),
  character: z.string(),
});

export type JoinEvent = z.infer<typeof JoinEventSchema>;

export function parseJoinEventFromSSE(
  rawData: string
): { success: true; data: JoinEvent } | { success: false; error: string } {
  try {
    const jsonData = JSON.parse(rawData);
    const result = JoinEventSchema.safeParse(jsonData);

    if (result.success) {
      return { success: true, data: result.data };
    } else {
      const errorMessage = result.error.issues
        .map((err) => `${err.path.join(".")}: ${err.message}`)
        .join(", ");
      return {
        success: false,
        error: `Invalid join event data: ${errorMessage}`,
      };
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
