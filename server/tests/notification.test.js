import "dotenv/config";

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";

import User from "../src/models/User.js";
import Notification from "../src/models/Notification.js";
import { createNotification } from "../src/services/notificationService.js";

let app;
let owner;
let anotherUser;
let ownerToken;
let anotherUserToken;
let ownerNotifications = [];
let anotherUserNotification;

const testEmails = [
  "notification.owner.test@example.com",
  "notification.other.test@example.com",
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
  await Notification.init();

  // Remove only notifications and users belonging to these test accounts.
  const existingUsers = await User.find({
    email: { $in: testEmails },
  }).select("_id");

  const existingIds = existingUsers.map((user) => user._id);

  await Notification.deleteMany({
    recipient: { $in: existingIds },
  });

  await User.deleteMany({
    email: { $in: testEmails },
  });

  owner = await User.create({
    name: "Notification Test Owner",
    email: testEmails[0],
    passwordHash: "automated-test-password-hash",
  });

  anotherUser = await User.create({
    name: "Another Notification Test User",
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

  ownerNotifications = await Notification.create([
    {
      recipient: owner._id,
      type: "project.created",
      title: "Project created",
      message: "Your project DevTrack was created.",
      resourceType: "project",
      isRead: false,
    },
    {
      recipient: owner._id,
      type: "task.completed",
      title: "Task completed",
      message: "Your task testing was completed.",
      resourceType: "task",
      isRead: false,
    },
    {
      recipient: owner._id,
      type: "issue.resolved",
      title: "Issue resolved",
      message: "Your issue was resolved.",
      resourceType: "issue",
      isRead: true,
    },
  ]);

  anotherUserNotification = await Notification.create({
    recipient: anotherUser._id,
    type: "project.created",
    title: "Private notification",
    message: "This notification belongs to another user.",
    resourceType: "project",
  });

  const appModule = await import("../src/app.js");
  app = appModule.default;

  console.log("Notification tests connected to isolated test database.");
});

after(async () => {
  if (owner?._id) {
    await Notification.deleteMany({ recipient: owner._id });
  }

  if (anotherUser?._id) {
    await Notification.deleteMany({ recipient: anotherUser._id });
  }

  await User.deleteMany({
    email: { $in: testEmails },
  });

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test("DevTrack Notification API", async (t) => {
  await t.test(
    "rejects notification requests without authentication",
    async () => {
      const response = await request(app).get("/api/notifications");

      assert.equal(response.status, 401);
    },
  );

  await t.test(
    "retrieves only the authenticated user's notifications",
    async () => {
      const response = await request(app)
        .get("/api/notifications")
        .set("Authorization", `Bearer ${ownerToken}`);

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
      assert.equal(response.body.notifications.length, 3);
      assert.equal(response.body.pagination.total, 3);

      assert.ok(
        response.body.notifications.every(
          (notification) =>
            notification.recipient.toString() === owner._id.toString(),
        ),
      );
    },
  );

  await t.test("supports pagination", async () => {
    const response = await request(app)
      .get("/api/notifications?page=1&limit=2")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.notifications.length, 2);
    assert.equal(response.body.pagination.page, 1);
    assert.equal(response.body.pagination.limit, 2);
    assert.equal(response.body.pagination.totalPages, 2);
  });

  await t.test("rejects invalid pagination parameters", async () => {
    const response = await request(app)
      .get("/api/notifications?page=0")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 400);
  });

  await t.test("retrieves unread notifications only", async () => {
    const response = await request(app)
      .get("/api/notifications?unreadOnly=true")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.notifications.length, 2);

    assert.ok(
      response.body.notifications.every(
        (notification) => notification.isRead === false,
      ),
    );
  });

  await t.test("returns the correct unread notification count", async () => {
    const response = await request(app)
      .get("/api/notifications/unread-count")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.unreadCount, 2);
  });

  await t.test("marks one notification as read", async () => {
    const notificationId = ownerNotifications[0]._id.toString();

    const response = await request(app)
      .patch(`/api/notifications/${notificationId}/read`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.notification.isRead, true);

    const updatedNotification = await Notification.findById(notificationId);

    assert.equal(updatedNotification.isRead, true);
  });

  await t.test(
    "rejects invalid notification IDs when marking as read",
    async () => {
      const response = await request(app)
        .patch("/api/notifications/invalid-id/read")
        .set("Authorization", `Bearer ${ownerToken}`);

      assert.equal(response.status, 400);
    },
  );

  await t.test(
    "does not allow marking another user's notification as read",
    async () => {
      const response = await request(app)
        .patch(`/api/notifications/${anotherUserNotification._id}/read`)
        .set("Authorization", `Bearer ${ownerToken}`);

      assert.equal(response.status, 404);

      const unchangedNotification = await Notification.findById(
        anotherUserNotification._id,
      );

      assert.equal(unchangedNotification.isRead, false);
    },
  );

  await t.test("marks all of the user's notifications as read", async () => {
    const response = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.modifiedCount, 1);

    const unreadCount = await Notification.countDocuments({
      recipient: owner._id,
      isRead: false,
    });

    assert.equal(unreadCount, 0);
  });

  await t.test(
    "does not modify another user's notifications when marking all as read",
    async () => {
      const response = await request(app)
        .patch("/api/notifications/read-all")
        .set("Authorization", `Bearer ${ownerToken}`);

      assert.equal(response.status, 200);

      const otherNotification = await Notification.findById(
        anotherUserNotification._id,
      );

      assert.equal(otherNotification.isRead, false);
    },
  );

  await t.test("deletes one notification", async () => {
    const notificationId = ownerNotifications[0]._id.toString();

    const response = await request(app)
      .delete(`/api/notifications/${notificationId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const deletedNotification = await Notification.findById(notificationId);

    assert.equal(deletedNotification, null);
  });

  await t.test(
    "does not allow deleting another user's notification",
    async () => {
      const response = await request(app)
        .delete(`/api/notifications/${anotherUserNotification._id}`)
        .set("Authorization", `Bearer ${ownerToken}`);

      assert.equal(response.status, 404);

      const unchangedNotification = await Notification.findById(
        anotherUserNotification._id,
      );

      assert.ok(unchangedNotification);
    },
  );

  await t.test(
    "deletes all notifications belonging to the authenticated user",
    async () => {
      const response = await request(app)
        .delete("/api/notifications")
        .set("Authorization", `Bearer ${ownerToken}`);

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
      assert.equal(response.body.deletedCount, 2);

      const remainingNotifications = await Notification.countDocuments({
        recipient: owner._id,
      });

      assert.equal(remainingNotifications, 0);
    },
  );

  await t.test(
    "does not delete another user's notifications when deleting all",
    async () => {
      const response = await request(app)
        .delete("/api/notifications")
        .set("Authorization", `Bearer ${ownerToken}`);

      assert.equal(response.status, 200);

      const otherNotification = await Notification.findById(
        anotherUserNotification._id,
      );

      assert.ok(otherNotification);
    },
  );

  await t.test(
    "returns an empty notification list for a user with no notifications",
    async () => {
      await Notification.deleteOne({
        _id: anotherUserNotification._id,
        recipient: anotherUser._id,
      });

      const response = await request(app)
        .get("/api/notifications")
        .set("Authorization", `Bearer ${anotherUserToken}`);

      assert.equal(response.status, 200);
      assert.equal(response.body.notifications.length, 0);
      assert.equal(response.body.pagination.total, 0);
      assert.equal(response.body.pagination.totalPages, 0);
    },
  );

  await t.test("respects the global notification preference", async () => {
    await User.findByIdAndUpdate(owner._id, {
      $set: {
        "preferences.notifications.enabled": false,
      },
    });

    const notification = await createNotification({
      recipient: owner._id,
      type: "project.created",
      title: "Project created",
      message: "This notification should not be created.",
      resourceType: "project",
    });

    assert.equal(notification, null);

    const count = await Notification.countDocuments({
      recipient: owner._id,
    });

    assert.equal(count, 0);
  });

  await t.test(
    "respects individual project, task, and issue preferences",
    async () => {
      const categories = [
        {
          key: "projects",
          type: "project.created",
          resourceType: "project",
        },
        {
          key: "tasks",
          type: "task.created",
          resourceType: "task",
        },
        {
          key: "issues",
          type: "issue.created",
          resourceType: "issue",
        },
      ];

      for (const category of categories) {
        await User.findByIdAndUpdate(owner._id, {
          $set: {
            "preferences.notifications.enabled": true,
            "preferences.notifications.projects": true,
            "preferences.notifications.tasks": true,
            "preferences.notifications.issues": true,
            [`preferences.notifications.${category.key}`]: false,
          },
        });

        const notification = await createNotification({
          recipient: owner._id,
          type: category.type,
          title: "Preference test",
          message: "This notification should be suppressed.",
          resourceType: category.resourceType,
        });

        assert.equal(
          notification,
          null,
          `${category.key} notifications should be disabled`,
        );
      }

      const count = await Notification.countDocuments({
        recipient: owner._id,
      });

      assert.equal(count, 0);
    },
  );

  await t.test(
    "creates notifications when the relevant preferences are enabled",
    async () => {
      await User.findByIdAndUpdate(owner._id, {
        $set: {
          "preferences.notifications.enabled": true,
          "preferences.notifications.projects": true,
          "preferences.notifications.tasks": true,
          "preferences.notifications.issues": true,
        },
      });

      const notification = await createNotification({
        recipient: owner._id,
        type: "project.created",
        title: "Project created",
        message: "Notification preferences allow this notification.",
        resourceType: "project",
      });

      assert.ok(notification);
      assert.equal(notification.resourceType, "project");

      const count = await Notification.countDocuments({
        recipient: owner._id,
      });

      assert.equal(count, 1);
    },
  );
});
