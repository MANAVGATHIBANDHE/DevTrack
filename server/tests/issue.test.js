import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";

import User from "../src/models/User.js";
import Project from "../src/models/Project.js";
import Issue from "../src/models/Issue.js";
import Notification from "../src/models/Notification.js";

let app;
let owner;
let anotherUser;
let ownerToken;
let anotherUserToken;
let ownerProject;
let anotherUserProject;
let createdIssueId;

const testEmails = [
  "issue.owner.test@example.com",
  "issue.other.test@example.com",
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
  await Issue.init();
  await Notification.init();

  // Remove only data belonging to these dedicated test accounts.
  const existingUsers = await User.find({
    email: { $in: testEmails },
  }).select("_id");

  const existingIds = existingUsers.map((user) => user._id);

  await Notification.deleteMany({
    recipient: { $in: existingIds },
  });

  await Issue.deleteMany({
    owner: { $in: existingIds },
  });

  await Project.deleteMany({
    owner: { $in: existingIds },
  });

  await User.deleteMany({
    email: { $in: testEmails },
  });

  owner = await User.create({
    name: "Issue Test Owner",
    email: testEmails[0],
    passwordHash: "automated-test-password-hash",
  });

  anotherUser = await User.create({
    name: "Another Issue Test User",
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
    title: "Owner Issue Test Project",
    owner: owner._id,
  });

  anotherUserProject = await Project.create({
    title: "Other User Issue Test Project",
    owner: anotherUser._id,
  });

  const appModule = await import("../src/app.js");
  app = appModule.default;

  console.log("Issue tests connected to isolated test database.");
});

after(async () => {
  if (owner?._id) {
    await Notification.deleteMany({ recipient: owner._id });
    await Issue.deleteMany({ owner: owner._id });
    await Project.deleteMany({ owner: owner._id });
  }

  if (anotherUser?._id) {
    await Notification.deleteMany({ recipient: anotherUser._id });
    await Issue.deleteMany({ owner: anotherUser._id });
    await Project.deleteMany({ owner: anotherUser._id });
  }

  await User.deleteMany({
    email: { $in: testEmails },
  });

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test("DevTrack Issue Management API", async (t) => {
  const issueData = {
    title: "Implement Issue Management",
    description: "Build and test issue management functionality.",
    status: "in-progress",
    priority: "critical",
    dueDate: "2027-03-31",
    project: ownerProject?._id.toString(),
  };

  await t.test("rejects issue creation without authentication", async () => {
    const response = await request(app).post("/api/issues").send(issueData);

    assert.equal(response.status, 401);
  });

  await t.test("creates an issue successfully", async () => {
    const response = await request(app)
      .post("/api/issues")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send(issueData);

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.issue.title, issueData.title);
    assert.equal(response.body.issue.status, issueData.status);
    assert.equal(response.body.issue.priority, issueData.priority);
    assert.equal(
      response.body.issue.project._id.toString(),
      ownerProject._id.toString(),
    );
    assert.equal(response.body.issue.owner.toString(), owner._id.toString());

    createdIssueId = response.body.issue._id;

    assert.ok(createdIssueId);

    const notification = await Notification.findOne({
      recipient: owner._id,
      type: "issue.created",
      resourceType: "issue",
      resourceId: createdIssueId,
    });

    assert.ok(notification, "Issue creation notification should exist.");
    assert.equal(notification.isRead, false);
  });

  await t.test("rejects invalid issue data", async () => {
    const response = await request(app)
      .post("/api/issues")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "AB",
        status: "invalid-status",
        priority: "urgent",
        dueDate: "2027-02-30",
        project: ownerProject._id.toString(),
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });

  await t.test("rejects issue creation without a project", async () => {
    const response = await request(app)
      .post("/api/issues")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "Issue Without Project",
      });

    assert.equal(response.status, 400);
  });

  await t.test(
    "prevents issue creation under another user's project",
    async () => {
      const response = await request(app)
        .post("/api/issues")
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
          title: "Unauthorized Project Issue",
          project: anotherUserProject._id.toString(),
        });

      assert.equal(response.status, 404);
    },
  );

  await t.test("retrieves issues belonging to the user", async () => {
    const response = await request(app)
      .get("/api/issues")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.issues[0]._id, createdIssueId);
    assert.equal(response.body.issues[0].project.title, ownerProject.title);
  });

  await t.test("filters issues by status", async () => {
    const response = await request(app)
      .get("/api/issues?status=in-progress")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.issues[0].status, "in-progress");
  });

  await t.test("filters issues by priority", async () => {
    const response = await request(app)
      .get("/api/issues?priority=critical")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.issues[0].priority, "critical");
  });

  await t.test("filters issues by project", async () => {
    const response = await request(app)
      .get(`/api/issues?project=${ownerProject._id}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
  });

  await t.test("searches issues by title", async () => {
    const response = await request(app)
      .get("/api/issues?search=Issue Management")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
  });

  await t.test("rejects an invalid issue status filter", async () => {
    const response = await request(app)
      .get("/api/issues?status=unknown")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("rejects an invalid issue priority filter", async () => {
    const response = await request(app)
      .get("/api/issues?priority=urgent")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("rejects an invalid project filter", async () => {
    const response = await request(app)
      .get("/api/issues?project=invalid-id")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("retrieves an issue by ID", async () => {
    const response = await request(app)
      .get(`/api/issues/${createdIssueId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.issue._id, createdIssueId);
  });

  await t.test("rejects an invalid issue ID", async () => {
    const response = await request(app)
      .get("/api/issues/invalid-id")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("updates an issue successfully", async () => {
    const response = await request(app)
      .patch(`/api/issues/${createdIssueId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "Updated Issue Management",
        priority: "high",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.issue.title, "Updated Issue Management");
    assert.equal(response.body.issue.status, "in-progress");
    assert.equal(response.body.issue.priority, "high");

    const notification = await Notification.findOne({
      recipient: owner._id,
      type: "issue.updated",
      resourceType: "issue",
      resourceId: createdIssueId,
    });

    assert.ok(notification, "Issue update notification should exist.");
    assert.equal(notification.isRead, false);
  });

  await t.test(
    "creates a resolution notification when issue is resolved",
    async () => {
      const response = await request(app)
        .patch(`/api/issues/${createdIssueId}`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
          status: "resolved",
        });

      assert.equal(response.status, 200);
      assert.equal(response.body.issue.status, "resolved");

      const notification = await Notification.findOne({
        recipient: owner._id,
        type: "issue.resolved",
        resourceType: "issue",
        resourceId: createdIssueId,
      });

      assert.ok(notification, "Issue resolution notification should exist.");
      assert.equal(notification.isRead, false);
    },
  );

  await t.test("rejects an empty issue update", async () => {
    const response = await request(app)
      .patch(`/api/issues/${createdIssueId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({});

    assert.equal(response.status, 400);
  });

  await t.test(
    "prevents moving an issue to another user's project",
    async () => {
      const response = await request(app)
        .patch(`/api/issues/${createdIssueId}`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
          project: anotherUserProject._id.toString(),
        });

      assert.equal(response.status, 404);
    },
  );

  await t.test("prevents another user from retrieving the issue", async () => {
    const response = await request(app)
      .get(`/api/issues/${createdIssueId}`)
      .set("Authorization", `Bearer ${anotherUserToken}`);

    assert.equal(response.status, 404);
  });

  await t.test("prevents another user from updating the issue", async () => {
    const response = await request(app)
      .patch(`/api/issues/${createdIssueId}`)
      .set("Authorization", `Bearer ${anotherUserToken}`)
      .send({
        title: "Unauthorized Issue Update",
      });

    assert.equal(response.status, 404);
  });

  await t.test("prevents another user from deleting the issue", async () => {
    const response = await request(app)
      .delete(`/api/issues/${createdIssueId}`)
      .set("Authorization", `Bearer ${anotherUserToken}`);

    assert.equal(response.status, 404);
  });

  await t.test("deletes the issue successfully", async () => {
    const response = await request(app)
      .delete(`/api/issues/${createdIssueId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const notification = await Notification.findOne({
      recipient: owner._id,
      type: "issue.deleted",
      resourceType: "issue",
      resourceId: createdIssueId,
    });

    assert.ok(notification, "Issue deletion notification should exist.");
    assert.equal(notification.isRead, false);
  });

  await t.test("returns 404 when retrieving a deleted issue", async () => {
    const response = await request(app)
      .get(`/api/issues/${createdIssueId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 404);
  });
});
