import { RequestWithSession } from "../types/index.js";
import { faker } from "@faker-js/faker";
import { v4 as uuidv4 } from "uuid";

/**
 * Retrieves or creates a user ID from the request session
 * Prioritizes session user ID, falls back to query parameter for backwards compatibility
 * Creates a new session user if none exists
 * 
 * @param req - Express request object with session
 * @returns Promise<string> - The user ID
 */
export const getUserId = async (req: RequestWithSession): Promise<string> => {
  // Prioritize session user ID
  let userId = req.session.user?.id;
  
  // If no session user, try to create one or use query parameter
  if (!userId) {
    if (req.query.userId) {
      console.log("creating session user data using query parameter")
      // For backwards compatibility, accept userId from query but create session
      userId = req.query.userId as string;
      // Create user session if it doesn't exist
      if (!req.session.user) {
        req.session.user = {
          id: userId,
          name: faker.internet.username(),
        };
      }
    } else {
      console.log("creating session user data using uuid")
      // No user ID provided at all, create a new session user
      userId = uuidv4();
      req.session.user = {
        id: userId,
        name: faker.internet.username(),
      };
    }
  }
  
  return userId;
};

/**
 * Ensures a user session exists and returns the user ID
 * Throws an error if user ID cannot be determined
 * 
 * @param req - Express request object with session
 * @returns Promise<string> - The user ID
 * @throws Error if user ID cannot be determined
 */
export const requireUserId = async (req: RequestWithSession): Promise<string> => {
  const userId = await getUserId(req);
  
  if (!userId) {
    throw new Error("User ID could not be determined");
  }
  
  return userId;
};

/**
 * Gets the current user from session, creating one if it doesn't exist
 * 
 * @param req - Express request object with session
 * @returns The user object from session
 */
export const getOrCreateUser = async (req: RequestWithSession) => {
  // Ensure user ID exists (this will create session if needed)
  await getUserId(req);
  
  // Return the user object from session
  return req.session.user!;
};
