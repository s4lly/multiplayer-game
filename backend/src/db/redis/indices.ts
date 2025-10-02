import { redisClient } from "@/config/redis";
import { RedisClientType } from "redis";

export async function createIndices(client: RedisClientType) {
  try {
    await client.ft.info("idx:games");
    console.log("index idx:games already exists");
  } catch (error) {
    await client.ft.create(
      "idx:games",
      {
        "$.gameId": {
          type: "TAG",
          AS: "gameId",
        },
        "$.playeres[*].playerId": {
          type: "TAG",
          AS: "palyerId",
        },
        "$.status": {
          type: "TAG",
          AS: "status",
        },
      },
      {
        ON: "JSON",
        PREFIX: "games:",
      }
    );
    console.log("crated index idx:games");
  }
}
