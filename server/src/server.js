import "dotenv/config";

import app from "./app.js";
import connectDatabase from "./config/database.js";

const PORT = process.env.PORT || 5000;

const validateEnvironment = () => {
  const requiredVariables = ["MONGODB_URI", "JWT_SECRET"];

  const missingVariables = requiredVariables.filter(
    (variable) => !process.env[variable]?.trim(),
  );

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVariables.join(", ")}`,
    );
  }

  const jwtSecret = process.env.JWT_SECRET.trim();

  if (
    jwtSecret.length < 32 ||
    jwtSecret === "replace_with_a_long_random_secret"
  ) {
    throw new Error(
      "JWT_SECRET must be a strong secret containing at least 32 characters.",
    );
  }

  // Production must have an explicitly configured frontend URL.
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.CLIENT_URL?.trim()
  ) {
    throw new Error(
      "CLIENT_URL must be configured when NODE_ENV is production.",
    );
  }
};

const startServer = async () => {
  try {
    validateEnvironment();

    await connectDatabase();

    app.listen(PORT, () => {
      console.log(`DevTrack API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
