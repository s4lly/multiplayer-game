import express from "express";
import { getUser } from "../controllers/authController.js";

const router = express.Router();

// Authentication routes
router.get("/user", getUser);

export default router;
