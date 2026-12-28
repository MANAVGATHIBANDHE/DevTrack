import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";

import User from "../src/models/User.js";
import Project from "../src/models/Project.js";
import Notification from "../src/models/Notification.js";

let app;
let owner;
let anotherUser;
let ownerToken;
let anotherUserToken;
let createdProjectId;

const testEmails = [
  "project.owner.test@example.com",
  "project.other.test@example.com",
];

before(async () => {
  process.env.JWT_SECRET =
    "devtrack-automated-test-secret-do-not-use-in-production";
  process.env.JWT_EXPIRES_IN = "1h";

  const testUri = process.env.MONGODB_TEST_URI;

  if (!testUri) {
    throw new Error("MONGODB_TEST_URI is missing.");
  }

  const parsedUri = new URL(testUri);

  if (parsedUri.pathname !== "/devtrack_test") {
    throw new Error("Safety check failed: tests must use devtrack_test.");
  }

  await mongoose.connect(testUri, {
    serverSelectionTimeoutMS: 10000,
  });

  if (mongoose.connection.name !== "devtrack_test") {
    throw new Error("Connected database is not devtrack_test.");
  }

  await User.init();
  await Project.init();
  await Notification.init();

  // Remove only records belonging to these dedicated test accounts.
  const existingUsers = await User.find({
    email: { $in: testEmails },
  }).select("_id");

  const existingIds = existingUsers.map((user) => user._id);

  await Notification.deleteMany({
    recipient: { $in: existingIds },
  });

  await Project.deleteMany({
    owner: { $in: existingIds },
  });

  await User.deleteMany({
    email: { $in: testEmails },
  });

  owner = await User.create({
    name: "Project Test Owner",
    email: testEmails[0],
    passwordHash: "automated-test-password-hash",
  });

  anotherUser = await User.create({
    name: "Another Test User",
    email: testEmails[1],
    passwordHash: "automated-test-password-hash",
  });

  ownerToken = jwt.sign({ sub: owner._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

  anotherUserToken = jwt.sign(
    { sub: anotherUser._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "1h" },
  );

  const appModule = await import("../src/app.js");
  app = appModule.default;

  console.log("Project tests connected to isolated test database.");
});

after(async () => {
  if (owner?._id) {
    await Notification.deleteMany({ recipient: owner._id });
    await Project.deleteMany({ owner: owner._id });
  }

  if (anotherUser?._id) {
    await Notification.deleteMany({ recipient: anotherUser._id });
    await Project.deleteMany({ owner: anotherUser._id });
  }

  await User.deleteMany({
    email: { $in: testEmails },
  });

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test("DevTrack Project Management API", async (t) => {
  const projectData = {
    title: "DevTrack Project Management",
    description: "Build project management functionality.",
    status: "active",
    priority: "high",
    dueDate: "2027-03-31",
  };

  await t.test("rejects project creation without authentication", async () => {
    const response = await request(app).post("/api/projects").send(projectData);

    assert.equal(response.status, 401);
  });

  await t.test("creates a project successfully", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send(projectData);

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.project.title, projectData.title);
    assert.equal(response.body.project.status, "active");
    assert.equal(response.body.project.priority, "high");
    assert.equal(response.body.project.owner.toString(), owner._id.toString());

    createdProjectId = response.body.project._id;

    assert.ok(createdProjectId);

    // Verify that project creation generates a database notification.
    const notification = await Notification.findOne({
      recipient: owner._id,
      type: "project.created",
      resourceId: createdProjectId,
    });

    assert.ok(notification, "Project creation notification should exist");
    assert.equal(notification.title, "Project created");
    assert.equal(notification.isRead, false);
  });

  await t.test("rejects invalid project data", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "AB",
        status: "invalid-status",
        dueDate: "2027-02-30",
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });

  await t.test(
    "retrieves dashboard statistics for the authenticated user",
    async () => {
      const response = await request(app)
        .get("/api/projects/dashboard/stats")
        .set("Authorization", `Bearer ${ownerToken}`);

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);

      assert.deepEqual(response.body.stats, {
        totalProjects: 1,
        planningProjects: 0,
        activeProjects: 1,
        completedProjects: 0,
        onHoldProjects: 0,
        highPriorityProjects: 1,
      });

      assert.equal(response.body.recentProjects.length, 1);
      assert.equal(response.body.recentProjects[0].title, projectData.title);
    },
  );

  await t.test(
    "returns zero statistics when another user has no projects",
    async () => {
      const response = await request(app)
        .get("/api/projects/dashboard/stats")
        .set("Authorization", `Bearer ${anotherUserToken}`);

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);

      assert.deepEqual(response.body.stats, {
        totalProjects: 0,
        planningProjects: 0,
        activeProjects: 0,
        completedProjects: 0,
        onHoldProjects: 0,
        highPriorityProjects: 0,
      });

      assert.deepEqual(response.body.recentProjects, []);
    },
  );

  await t.test(
    "rejects dashboard statistics without authentication",
    async () => {
      const response = await request(app).get("/api/projects/dashboard/stats");

      assert.equal(response.status, 401);
    },
  );

  await t.test("retrieves projects belonging to the user", async () => {
    const response = await request(app)
      .get("/api/projects")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.projects[0]._id, createdProjectId);
  });

  await t.test("filters projects by status", async () => {
    const response = await request(app)
      .get("/api/projects?status=active")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.projects[0].status, "active");
  });

  await t.test("searches projects by title", async () => {
    const response = await request(app)
      .get("/api/projects?search=DevTrack")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
  });

  await t.test("rejects invalid status filter", async () => {
    const response = await request(app)
      .get("/api/projects?status=unknown")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("retrieves a project by ID", async () => {
    const response = await request(app)
      .get(`/api/projects/${createdProjectId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.project._id, createdProjectId);
  });

  await t.test("rejects an invalid project ID", async () => {
    const response = await request(app)
      .get("/api/projects/invalid-id")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("updates a project successfully", async () => {
    const response = await request(app)
      .patch(`/api/projects/${createdProjectId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "DevTrack Updated Project",
        status: "completed",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.project.title, "DevTrack Updated Project");
    assert.equal(response.body.project.status, "completed");

    // Verify that project updates generate a database notification.
    const notification = await Notification.findOne({
      recipient: owner._id,
      type: "project.updated",
      resourceId: createdProjectId,
    });

    assert.ok(notification, "Project update notification should exist");
    assert.equal(notification.title, "Project updated");
  });

  await t.test("rejects an empty project update", async () => {
    const response = await request(app)
      .patch(`/api/projects/${createdProjectId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({});

    assert.equal(response.status, 400);
  });

  await t.test("prevents another user from accessing the project", async () => {
    const response = await request(app)
      .get(`/api/projects/${createdProjectId}`)
      .set("Authorization", `Bearer ${anotherUserToken}`);

    assert.equal(response.status, 404);
  });

  await t.test("prevents another user from updating the project", async () => {
    const response = await request(app)
      .patch(`/api/projects/${createdProjectId}`)
      .set("Authorization", `Bearer ${anotherUserToken}`)
      .send({
        title: "Unauthorized Update",
      });

    assert.equal(response.status, 404);
  });

  await t.test("prevents another user from deleting the project", async () => {
    const response = await request(app)
      .delete(`/api/projects/${createdProjectId}`)
      .set("Authorization", `Bearer ${anotherUserToken}`);

    assert.equal(response.status, 404);
  });

  await t.test("deletes the project successfully", async () => {
    const response = await request(app)
      .delete(`/api/projects/${createdProjectId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    // Verify that project deletion generates a database notification.
    const notification = await Notification.findOne({
      recipient: owner._id,
      type: "project.deleted",
      resourceId: createdProjectId,
    });

    assert.ok(notification, "Project deletion notification should exist");
    assert.equal(notification.title, "Project deleted");
  });

  await t.test("returns 404 when retrieving a deleted project", async () => {
    const response = await request(app)
      .get(`/api/projects/${createdProjectId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 404);
  });
});
