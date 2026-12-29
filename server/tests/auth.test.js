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

  // Clean only the isolated test database.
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

test("DevTrack authentication and profile API", async (t) => {
  const user = {
    name: "Test Developer",
    email: "test.developer@example.com",
    password: "TestPassword@2026",
  };

  const secondUser = {
    name: "Another Developer",
    email: "existing.account@example.com",
    password: "AnotherPassword@2026",
  };

  const updatedPassword = "UpdatedPassword@2026";

  let token;

  await t.test("registers a new user", async () => {
    const response = await request(app).post("/api/auth/register").send(user);

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.user.email, user.email);
    assert.ok(response.body.token);
    assert.equal(response.body.user.role, "user");
    assert.equal(response.body.user.passwordHash, undefined);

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

  await t.test("rejects incorrect login password", async () => {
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

  await t.test("rejects profile updates without authentication", async () => {
    const response = await request(app)
      .patch("/api/auth/profile")
      .send({ name: "Updated Developer" });

    assert.equal(response.status, 401);
  });

  await t.test("rejects password changes without authentication", async () => {
    const response = await request(app).patch("/api/auth/password").send({
      currentPassword: user.password,
      newPassword: updatedPassword,
    });

    assert.equal(response.status, 401);
  });

  await t.test("updates the authenticated user's profile", async () => {
    const response = await request(app)
      .patch("/api/auth/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Updated Developer",
        email: "updated.developer@example.com",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.user.name, "Updated Developer");
    assert.equal(response.body.user.email, "updated.developer@example.com");
    assert.equal(response.body.user.passwordHash, undefined);

    user.name = response.body.user.name;
    user.email = response.body.user.email;
  });

  await t.test(
    "returns the updated profile from the current-user route",
    async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      assert.equal(response.status, 200);
      assert.equal(response.body.user.name, user.name);
      assert.equal(response.body.user.email, user.email);
    },
  );

  await t.test("rejects an empty profile update", async () => {
    const response = await request(app)
      .patch("/api/auth/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({});

    assert.equal(response.status, 400);
  });

  await t.test("rejects an invalid profile email", async () => {
    const response = await request(app)
      .patch("/api/auth/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "invalid-email" });

    assert.equal(response.status, 400);
  });

  await t.test(
    "creates a second account for duplicate-email testing",
    async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send(secondUser);

      assert.equal(response.status, 201);
      assert.equal(response.body.user.email, secondUser.email);
    },
  );

  await t.test(
    "rejects a profile email already used by another account",
    async () => {
      const response = await request(app)
        .patch("/api/auth/profile")
        .set("Authorization", `Bearer ${token}`)
        .send({ email: secondUser.email });

      assert.equal(response.status, 409);
    },
  );

  await t.test("rejects an incorrect current password", async () => {
    const response = await request(app)
      .patch("/api/auth/password")
      .set("Authorization", `Bearer ${token}`)
      .send({
        currentPassword: "WrongPassword@123",
        newPassword: updatedPassword,
      });

    assert.equal(response.status, 401);
  });

  await t.test(
    "rejects using the current password as the new password",
    async () => {
      const response = await request(app)
        .patch("/api/auth/password")
        .set("Authorization", `Bearer ${token}`)
        .send({
          currentPassword: user.password,
          newPassword: user.password,
        });

      assert.equal(response.status, 400);
    },
  );

  await t.test("rejects a new password that is too short", async () => {
    const response = await request(app)
      .patch("/api/auth/password")
      .set("Authorization", `Bearer ${token}`)
      .send({
        currentPassword: user.password,
        newPassword: "123",
      });

    assert.equal(response.status, 400);
  });

  await t.test("changes the password successfully", async () => {
    const response = await request(app)
      .patch("/api/auth/password")
      .set("Authorization", `Bearer ${token}`)
      .send({
        currentPassword: user.password,
        newPassword: updatedPassword,
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(
      response.body.message,
      "Password changed successfully. Please sign in again.",
    );
    assert.equal(response.body.user, undefined);

    user.password = updatedPassword;
  });

  await t.test("rejects login with the old password", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "TestPassword@2026",
    });

    assert.equal(response.status, 401);
  });

  await t.test("allows login with the new password", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: user.password,
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.ok(response.body.token);

    token = response.body.token;
  });

    await t.test(
      "rejects preference updates without authentication",
      async () => {
        const response = await request(app)
          .patch("/api/auth/preferences")
          .send({ theme: "dark" });

        assert.equal(response.status, 401);
      },
    );

    await t.test(
      "returns default preferences for the authenticated user",
      async () => {
        const response = await request(app)
          .get("/api/auth/me")
          .set("Authorization", `Bearer ${token}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.user.preferences.theme, "system");
        assert.deepEqual(response.body.user.preferences.notifications, {
          enabled: true,
          projects: true,
          tasks: true,
          issues: true,
        });
      },
    );

    await t.test("updates the user's theme preference", async () => {
      const response = await request(app)
        .patch("/api/auth/preferences")
        .set("Authorization", `Bearer ${token}`)
        .send({ theme: "dark" });

      assert.equal(response.status, 200);
      assert.equal(response.body.preferences.theme, "dark");
    });

    await t.test("updates notification preferences partially", async () => {
      const response = await request(app)
        .patch("/api/auth/preferences")
        .set("Authorization", `Bearer ${token}`)
        .send({
          notifications: {
            tasks: false,
            issues: false,
          },
        });

      assert.equal(response.status, 200);
      assert.equal(response.body.preferences.notifications.enabled, true);
      assert.equal(response.body.preferences.notifications.projects, true);
      assert.equal(response.body.preferences.notifications.tasks, false);
      assert.equal(response.body.preferences.notifications.issues, false);
    });

    await t.test(
      "persists preferences in the current-user response",
      async () => {
        const response = await request(app)
          .get("/api/auth/me")
          .set("Authorization", `Bearer ${token}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.user.preferences.theme, "dark");
        assert.equal(response.body.user.preferences.notifications.tasks, false);
        assert.equal(
          response.body.user.preferences.notifications.issues,
          false,
        );
      },
    );

    await t.test("rejects an unsupported theme", async () => {
      const response = await request(app)
        .patch("/api/auth/preferences")
        .set("Authorization", `Bearer ${token}`)
        .send({ theme: "blue" });

      assert.equal(response.status, 400);
    });

    await t.test("rejects an empty preference update", async () => {
      const response = await request(app)
        .patch("/api/auth/preferences")
        .set("Authorization", `Bearer ${token}`)
        .send({});

      assert.equal(response.status, 400);
    });

    await t.test("rejects unknown preference fields", async () => {
      const response = await request(app)
        .patch("/api/auth/preferences")
        .set("Authorization", `Bearer ${token}`)
        .send({ theme: "dark", unknownSetting: true });

      assert.equal(response.status, 400);
    });
});
