import { z } from "zod";

export const EndEventSchema = z.object({
  winner: z.string().nullable(),
  status: z.enum(["before-game", "playing", "paused", "after-game"]),
});

export type EndEvent = z.infer<typeof EndEventSchema>;

export function parseEndEventFromSSE(
  rawData: string
): { success: true; data: EndEvent } | { success: false; error: string } {
  try {
    const jsonData = JSON.parse(rawData);
    const result = EndEventSchema.safeParse(jsonData);

    if (result.success) {
      return { success: true, data: result.data };
    } else {
      const errorMessage = result.error.issues
        .map((err) => `${err.path.join(".")}: ${err.message}`)
        .join(", ");
      return {
        success: false,
        error: `Invalid end event data: ${errorMessage}`,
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
