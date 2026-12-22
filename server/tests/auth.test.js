import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import User from "../src/models/User.js";

let app;

before(async () => {
  process.env.JWT_SECRET =
    "devtrack-automated-test-secret-do-not-use-in-production";

  process.env.JWT_EXPIRES_IN = "1h";

  const testUri = process.env.MONGODB_TEST_URI;

  if (!testUri) {
    throw new Error("MONGODB_TEST_URI is missing. Tests cannot run.");
  }

  const parsedUri = new URL(testUri);

  if (parsedUri.pathname !== "/devtrack_test") {
    throw new Error(
      "Safety check failed: tests must use the devtrack_test database.",
    );
  }

  await mongoose.connect(testUri, {
    serverSelectionTimeoutMS: 10000,
  });

  if (mongoose.connection.name !== "devtrack_test") {
    throw new Error("Connected database is not devtrack_test. Aborting tests.");
  }

  await User.init();

  // Clean only the test database's User collection.
  await User.deleteMany({});

  const appModule = await import("../src/app.js");
  app = appModule.default;

  console.log("Connected to isolated test database.");
});

after(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test("DevTrack authentication API", async (t) => {
  const user = {
    name: "Test Developer",
    email: "test.developer@example.com",
    password: "TestPassword@2026",
  };

  let token;

  await t.test("registers a new user", async () => {
    const response = await request(app).post("/api/auth/register").send(user);

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.user.email, user.email);
    assert.ok(response.body.token);
    assert.equal(response.body.user.role, "user");

    token = response.body.token;
  });

  await t.test("rejects duplicate registration", async () => {
    const response = await request(app).post("/api/auth/register").send(user);

    assert.equal(response.status, 409);
  });

  await t.test("logs in with correct credentials", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: user.password,
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.ok(response.body.token);

    token = response.body.token;
  });

  await t.test("rejects incorrect password", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "WrongPassword@123",
    });

    assert.equal(response.status, 401);
  });

  await t.test("rejects invalid registration data", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "A",
      email: "invalid-email",
      password: "123",
    });

    assert.equal(response.status, 400);
  });

  await t.test("allows access to protected route with JWT", async () => {
    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.user.email, user.email);
  });

  await t.test("rejects access without JWT", async () => {
    const response = await request(app).get("/api/auth/me");

    assert.equal(response.status, 401);
  });

  await t.test("rejects an invalid JWT", async () => {
    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer invalid.token.value");

    assert.equal(response.status, 401);
  });
});
