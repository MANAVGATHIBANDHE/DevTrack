import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    type: {
      type: String,
      required: true,
      enum: [
        "project.created",
        "project.updated",
        "project.deleted",
        "task.created",
        "task.updated",
        "task.completed",
        "task.deleted",
        "issue.created",
        "issue.updated",
        "issue.resolved",
        "issue.deleted",
      ],
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    resourceType: {
      type: String,
      enum: ["project", "task", "issue"],
      required: true,
    },

    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// Efficiently retrieve a user's notifications, newest first.
notificationSchema.index({
  recipient: 1,
  createdAt: -1,
});

// Efficiently retrieve unread notifications for a user.
notificationSchema.index({
  recipient: 1,
  isRead: 1,
  createdAt: -1,
});

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
