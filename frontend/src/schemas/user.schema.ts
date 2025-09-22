import { z } from "zod";

export const UserSchema = z.object({
  id: z.string().min(1, "User ID is required"),
  name: z.string().min(1, "User name is required"),
});

export type User = z.infer<typeof UserSchema>;

export async function parseUserFromAPI(
  res: Response
): Promise<{ success: true; data: User } | { success: false; error: string }> {
  try {
    const rawData = await res.json();
    const result = UserSchema.safeParse(rawData);

    if (result.success) {
      return { success: true, data: result.data };
    } else {
      const errorMessage = result.error.issues
        .map((err) => `${err.path.join(".")}: ${err.message}`)
        .join(", ");
      return { success: false, error: `Invalid user data: ${errorMessage}` };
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
