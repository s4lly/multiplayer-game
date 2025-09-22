import express from "express";
import { getStatus, gameStream, gameMoves, games } from "../controllers/gameController.js";
import { lobby, lobbyAll } from "../controllers/lobbyController.js";

const router = express.Router();

// System routes
router.get("/status", getStatus);

// Game routes - following REST conventions
router.post("/games", games);                                  // Create a new game
router.get("/games/:gameId/stream", gameStream);              // Join an existing game (SSE stream)
router.post("/games/:gameId/moves", gameMoves);               // Make a move in a game

// Lobby routes
router.get("/lobby", lobby);                                  // Get user's lobby data
router.get("/lobby/all", lobbyAll);                          // Get all lobby data (admin)

export default router;
