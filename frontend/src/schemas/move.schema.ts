import { z } from "zod";

export const MoveEventSchema = z.object({
  moveId: z.string().min(1, "Move ID is required"),
  playerId: z.string().min(1, "Player ID is required"),
  character: z.string().min(1, "Character is required"),
  next: z.string().min(1, "Next player ID is required"),
  cell: z.object({
    r: z.number().int().min(0).max(2, "R position must be between 0 and 2"),
    c: z.number().int().min(0).max(2, "C position must be between 0 and 2"),
  }),
});

export type MoveEvent = z.infer<typeof MoveEventSchema>;

export function parseMoveEventFromSSE(
  rawData: string
): { success: true; data: MoveEvent } | { success: false; error: string } {
  try {
    const jsonData = JSON.parse(rawData);
    const result = MoveEventSchema.safeParse(jsonData);

    if (result.success) {
      return { success: true, data: result.data };
    } else {
      const errorMessage = result.error.issues
        .map((err) => `${err.path.join(".")}: ${err.message}`)
        .join(", ");
      return {
        success: false,
        error: `Invalid move event data: ${errorMessage}`,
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
