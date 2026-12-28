import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  deleteAllNotifications,
} from "../controllers/notificationController.js";

const router = express.Router();

// Every notification endpoint requires authentication.
router.use(protect);

// Keep fixed routes before the parameterized notification ID route.
router.get("/unread-count", getUnreadNotificationCount);
router.patch("/read-all", markAllNotificationsAsRead);

router.route("/").get(getNotifications).delete(deleteAllNotifications);

router.route("/:notificationId/read").patch(markNotificationAsRead);

router.route("/:notificationId").delete(deleteNotification);

export default router;
