import express, { Response } from "express";
import cors from "cors";
import session from "express-session";
import bodyParser from "body-parser";
import path from "path";
import { fileURLToPath } from "url";

// Route imports
import authRoutes from "./routes/auth.js";
import apiRoutes from "./routes/api.js";

// Type imports
import { redisClient } from "./config/redis.js";
import { createIndices } from "./db/redis/indices.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 5001;

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Origin",
      "X-Requested-With",
      "Accept",
    ],
    credentials: true,
  })
);

app.use(
  session({
    secret: "your-secret-key",
    resave: false,
    saveUninitialized: true,
    cookie: {
      secure: false, // Set to true in production with HTTPS
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
  })
);

app.use(bodyParser.json());

// Route middleware
app.use("/auth", authRoutes);
app.use("/api", apiRoutes);

// app.post("/api/foo", async (req, res) => {
//   const { gameId } = req.body;

//   const client = await createClient()
//     .on("error", (err) => console.log("Redis Client Error", err))
//     .connect();

//   if (await client.exists(`games:${gameId}`)) {
//     return res.status(409).json({
//       error: "Game already exists",
//       message: "The requested game already exists",
//       gameId,
//     });
//   }

//   client.json.set(`games:${gameId}`, "$", {
//     gameId,
//     moves: [],
//     players: [],
//     next: null,
//     winner: null,
//     status: "before-game",
//   });

//   const game = await client.json.get(`games:${gameId}`);
//   console.log(game);

//   return res.json(game);
// });

app.use(express.static(path.join(__dirname, "../../frontend/dist")));
app.get("/{*any}", (_, res: Response) => {
  res.sendFile(path.join(__dirname, "../../frontend/dist/index.html"));
});

async function startServer() {
  await redisClient.connect();
  const client = redisClient.getClient();

  await createIndices(client);

  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

startServer();
