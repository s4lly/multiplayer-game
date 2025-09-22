import { Response } from "express";
import { lobbyService } from "../services/lobbyService.js";
import { gameStateService } from "../services/gameStateService.js";
import { RequestWithSession } from "../types/index.js";
import { getUserId, requireUserId } from "../utils/authUtils.js";

/**
 * Get lobby data for the authenticated user
 * Returns all waiting games and unfinished games where the user is a player
 * 
 * Route: GET /api/lobby
 * 
 * Returns:
 * - 200: Successfully retrieved lobby data
 * - 401: Unauthorized (missing user authentication)
 * - 500: Internal Server Error
 * 
 * Response format:
 * {
 *   "success": true,
 *   "data": {
 *     "waitingGames": [
 *       {
 *         "gameId": "uuid",
 *         "players": [...],
 *         "status": "before-game",
 *         "movesCount": 0,
 *         "sessionCount": 1
 *       }
 *     ],
 *     "unfinishedGames": [
 *       {
 *         "gameId": "uuid", 
 *         "players": [...],
 *         "status": "playing" | "paused",
 *         "movesCount": 5,
 *         "sessionCount": 2
 *       }
 *     ]
 *   }
 * }
 */
export const lobby = async (req: RequestWithSession, res: Response) => {
  try {
    // Require user authentication
    const userId = await requireUserId(req);
    
    console.log(`Getting lobby data for user: ${userId}`);

    // Get lobby data using the lobby service
    const lobbyData = await lobbyService.getUserLobbyData({
      userId,
      gameStateService,
    });

    return res.json({
      success: true,
      data: lobbyData,
    });
  } catch (error) {
    console.error("Error getting lobby data:", error);
    
    if (error instanceof Error) {
      if (error.message.includes("User authentication required")) {
        return res.status(401).json({
          success: false,
          message: "User authentication required",
        });
      }
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * Get all lobby data (for admin/system purposes)
 * Returns all waiting games and unfinished games in the system
 * 
 * Route: GET /api/lobby/all
 * 
 * Returns:
 * - 200: Successfully retrieved all lobby data
 * - 401: Unauthorized (missing user authentication)
 * - 500: Internal Server Error
 */
export const lobbyAll = async (req: RequestWithSession, res: Response) => {
  try {
    // Require user authentication
    const userId = await requireUserId(req);
    
    console.log(`Getting all lobby data requested by user: ${userId}`);

    // Get all lobby data using the lobby service
    const waitingGames = lobbyService.getAllWaitingGames(gameStateService);
    const unfinishedGames = lobbyService.getAllUnfinishedGames(gameStateService);

    return res.json({
      success: true,
      data: {
        waitingGames,
        unfinishedGames,
      },
    });
  } catch (error) {
    console.error("Error getting all lobby data:", error);
    
    if (error instanceof Error) {
      if (error.message.includes("User authentication required")) {
        return res.status(401).json({
          success: false,
          message: "User authentication required",
        });
      }
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
