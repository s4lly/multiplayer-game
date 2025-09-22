import { Response } from "express";
import { RequestWithSession } from "../types/index.js";
import { getOrCreateUser } from "../utils/authUtils.js";

/**
 * Get or create user session
 * If no user exists in session, creates a new user with fake data
 */
export const getUser = async (req: RequestWithSession, res: Response) => {
  try {
    const user = await getOrCreateUser(req);

    req.session.save((err: any) => {
      if (err) {
        console.error("Session save error:", err);
        res.status(500).json({ error: "Failed to save session" });
        return;
      }

      console.log("User session retrieved/created:", user);
      res.json(user);
    });
  } catch (error) {
    console.error("Error getting user:", error);
    res.status(500).json({ error: "Failed to get user" });
  }
};
