import { z } from "zod";

export const StatusEventSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("waiting"),
  }),
  z.object({
    state: z.literal("playing"),
    next: z.string().min(1, "Next player ID is required"),
  }),
]);

export type StatusEvent = z.infer<typeof StatusEventSchema>;

export function parseStatusEventFromSSE(
  rawData: string
): { success: true; data: StatusEvent } | { success: false; error: string } {
  try {
    const jsonData = JSON.parse(rawData);
    const result = StatusEventSchema.safeParse(jsonData);

    if (result.success) {
      return { success: true, data: result.data };
    } else {
      const errorMessage = result.error.issues
        .map((err) => `${err.path.join(".")}: ${err.message}`)
        .join(", ");
      return { success: false, error: `Invalid status event data: ${errorMessage}` };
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
