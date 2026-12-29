import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";

import authRoutes from "./routes/authRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import issueRoutes from "./routes/issueRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

const app = express();

app.use(helmet());

const clientOrigin =
  process.env.CLIENT_URL ||
  (process.env.NODE_ENV === "production" ? false : "http://localhost:5173");

app.use(
  cors({
    origin: clientOrigin,
  }),
);

app.use(express.json({ limit: "10kb" }));
morgan.token("safe-url", (req) => req.path);

app.use(
  morgan(
    process.env.NODE_ENV === "production"
      ? ":method :safe-url :status :response-time ms"
      : "dev",
  ),
);

app.get("/api/health", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected
      ? "DevTrack API and database are healthy!"
      : "Database connection unavailable",
    database: databaseConnected ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/issues", issueRoutes);
app.use("/api/notifications", notificationRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
