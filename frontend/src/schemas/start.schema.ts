import { z } from "zod";

export const StartEventSchema = z.object({
  next: z.string().nullable(),
  status: z.enum(["before-game", "playing", "paused", "after-game"]),
});

export type StartEvent = z.infer<typeof StartEventSchema>;

// TODO consider renaming to "status" event. i want to use for pure status updates.
export function parseStartEventFromSSE(
  rawData: string
): { success: true; data: StartEvent } | { success: false; error: string } {
  try {
    const jsonData = JSON.parse(rawData);
    const result = StartEventSchema.safeParse(jsonData);

    if (result.success) {
      return { success: true, data: result.data };
    } else {
      const errorMessage = result.error.issues
        .map((err) => `${err.path.join(".")}: ${err.message}`)
        .join(", ");
      return {
        success: false,
        error: `Invalid start event data: ${errorMessage}`,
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
