import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";

import User from "../src/models/User.js";
import Project from "../src/models/Project.js";
import Task from "../src/models/Task.js";
import Notification from "../src/models/Notification.js";

let app;
let owner;
let anotherUser;
let ownerToken;
let anotherUserToken;
let ownerProject;
let anotherUserProject;
let createdTaskId;

const testEmails = [
  "task.owner.test@example.com",
  "task.other.test@example.com",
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
  await Task.init();
  await Notification.init();

  // Remove only data belonging to these dedicated test accounts.
  const existingUsers = await User.find({
    email: { $in: testEmails },
  }).select("_id");

  const existingIds = existingUsers.map((user) => user._id);

  await Notification.deleteMany({
    recipient: { $in: existingIds },
  });

  await Task.deleteMany({
    owner: { $in: existingIds },
  });

  await Project.deleteMany({
    owner: { $in: existingIds },
  });

  await User.deleteMany({
    email: { $in: testEmails },
  });

  owner = await User.create({
    name: "Task Test Owner",
    email: testEmails[0],
    passwordHash: "automated-test-password-hash",
  });

  anotherUser = await User.create({
    name: "Another Task Test User",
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

  ownerProject = await Project.create({
    title: "Owner Task Test Project",
    owner: owner._id,
  });

  anotherUserProject = await Project.create({
    title: "Other User Task Test Project",
    owner: anotherUser._id,
  });

  const appModule = await import("../src/app.js");
  app = appModule.default;

  console.log("Task tests connected to isolated test database.");
});

after(async () => {
  if (owner?._id) {
    await Notification.deleteMany({ recipient: owner._id });
    await Task.deleteMany({ owner: owner._id });
    await Project.deleteMany({ owner: owner._id });
  }

  if (anotherUser?._id) {
    await Notification.deleteMany({ recipient: anotherUser._id });
    await Task.deleteMany({ owner: anotherUser._id });
    await Project.deleteMany({ owner: anotherUser._id });
  }

  await User.deleteMany({
    email: { $in: testEmails },
  });

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test("DevTrack Task Management API", async (t) => {
  const taskData = {
    title: "Implement Task Management",
    description: "Build and test task management functionality.",
    status: "in-progress",
    priority: "high",
    dueDate: "2027-03-31",
    project: ownerProject?._id.toString(),
  };

  await t.test("rejects task creation without authentication", async () => {
    const response = await request(app).post("/api/tasks").send(taskData);

    assert.equal(response.status, 401);
  });

  await t.test("creates a task successfully", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send(taskData);

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.task.title, taskData.title);
    assert.equal(response.body.task.status, taskData.status);
    assert.equal(response.body.task.priority, taskData.priority);
    assert.equal(
      response.body.task.project.toString(),
      ownerProject._id.toString(),
    );
    assert.equal(response.body.task.owner.toString(), owner._id.toString());

    createdTaskId = response.body.task._id;

    assert.ok(createdTaskId);

    const notification = await Notification.findOne({
      recipient: owner._id,
      type: "task.created",
      resourceType: "task",
      resourceId: createdTaskId,
    });

    assert.ok(notification, "Task creation notification should exist.");
    assert.equal(notification.isRead, false);
    assert.equal(notification.title, "Task created");
  });

  await t.test("rejects invalid task data", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "AB",
        status: "invalid-status",
        dueDate: "2027-02-30",
        project: ownerProject._id.toString(),
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });

  await t.test("rejects task creation without a project", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "Task Without Project",
      });

    assert.equal(response.status, 400);
  });

  await t.test(
    "prevents task creation under another user's project",
    async () => {
      const response = await request(app)
        .post("/api/tasks")
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
          title: "Unauthorized Project Task",
          project: anotherUserProject._id.toString(),
        });

      assert.equal(response.status, 404);
    },
  );

  await t.test("retrieves tasks belonging to the user", async () => {
    const response = await request(app)
      .get("/api/tasks")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.tasks[0]._id, createdTaskId);
    assert.equal(response.body.tasks[0].project.title, ownerProject.title);
  });

  await t.test("filters tasks by status", async () => {
    const response = await request(app)
      .get("/api/tasks?status=in-progress")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.tasks[0].status, "in-progress");
  });

  await t.test("filters tasks by priority", async () => {
    const response = await request(app)
      .get("/api/tasks?priority=high")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
  });

  await t.test("filters tasks by project", async () => {
    const response = await request(app)
      .get(`/api/tasks?project=${ownerProject._id}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
  });

  await t.test("searches tasks by title", async () => {
    const response = await request(app)
      .get("/api/tasks?search=Task Management")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
  });

  await t.test("rejects an invalid task status filter", async () => {
    const response = await request(app)
      .get("/api/tasks?status=unknown")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("rejects an invalid project filter", async () => {
    const response = await request(app)
      .get("/api/tasks?project=invalid-id")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("retrieves a task by ID", async () => {
    const response = await request(app)
      .get(`/api/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.task._id, createdTaskId);
  });

  await t.test("rejects an invalid task ID", async () => {
    const response = await request(app)
      .get("/api/tasks/invalid-id")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("updates a task successfully", async () => {
    const response = await request(app)
      .patch(`/api/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "Updated Task Management",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.task.title, "Updated Task Management");
    assert.equal(response.body.task.status, "in-progress");

    const notification = await Notification.findOne({
      recipient: owner._id,
      type: "task.updated",
      resourceType: "task",
      resourceId: createdTaskId,
    });

    assert.ok(notification, "Task update notification should exist.");
    assert.equal(notification.isRead, false);
  });

  await t.test(
    "creates a completion notification when task is completed",
    async () => {
      const response = await request(app)
        .patch(`/api/tasks/${createdTaskId}`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
          status: "done",
        });

      assert.equal(response.status, 200);
      assert.equal(response.body.task.status, "done");

      const notification = await Notification.findOne({
        recipient: owner._id,
        type: "task.completed",
        resourceType: "task",
        resourceId: createdTaskId,
      });

      assert.ok(notification, "Task completion notification should exist.");
      assert.equal(notification.isRead, false);
    },
  );

  await t.test("rejects an empty task update", async () => {
    const response = await request(app)
      .patch(`/api/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({});

    assert.equal(response.status, 400);
  });

  await t.test(
    "prevents assigning a task to another user's project",
    async () => {
      const response = await request(app)
        .patch(`/api/tasks/${createdTaskId}`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
          project: anotherUserProject._id.toString(),
        });

      assert.equal(response.status, 404);
    },
  );

  await t.test("prevents another user from retrieving the task", async () => {
    const response = await request(app)
      .get(`/api/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${anotherUserToken}`);

    assert.equal(response.status, 404);
  });

  await t.test("prevents another user from updating the task", async () => {
    const response = await request(app)
      .patch(`/api/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${anotherUserToken}`)
      .send({
        title: "Unauthorized Update",
      });

    assert.equal(response.status, 404);
  });

  await t.test("prevents another user from deleting the task", async () => {
    const response = await request(app)
      .delete(`/api/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${anotherUserToken}`);

    assert.equal(response.status, 404);
  });

  await t.test("deletes the task successfully", async () => {
    const response = await request(app)
      .delete(`/api/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const notification = await Notification.findOne({
      recipient: owner._id,
      type: "task.deleted",
      resourceType: "task",
      resourceId: createdTaskId,
    });

    assert.ok(notification, "Task deletion notification should exist.");
    assert.equal(notification.isRead, false);
  });

  await t.test("returns 404 when retrieving a deleted task", async () => {
    const response = await request(app)
      .get(`/api/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 404);
  });
});
