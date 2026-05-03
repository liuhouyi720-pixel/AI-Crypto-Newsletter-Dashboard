import express from "express";
import cors from "cors";
import { ZodError } from "zod";
import { env } from "./configEnv";
import { apiRouter } from "./routes/api";

export const createApp = () => {
  const app = express();

  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: false
    })
  );

  app.use(express.json({ limit: "2mb" }));
  app.use("/api", apiRouter);

  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error instanceof ZodError) {
      return res.status(400).json({
        error: "Invalid request",
        details: error.flatten()
      });
    }

    const message = error instanceof Error ? error.message : "Internal Server Error";
    res.status(500).json({ error: message });
  });

  return app;
};
