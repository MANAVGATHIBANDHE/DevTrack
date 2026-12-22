import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  deleteTask,
} from "../controllers/taskController.js";

const router = express.Router();

// All task endpoints require authentication.
router.use(protect);

// Task collection.
router.route("/").post(createTask).get(getTasks);

// Individual task.
router.route("/:taskId").get(getTaskById).patch(updateTask).delete(deleteTask);

export default router;
