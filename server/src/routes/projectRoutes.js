import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
  getDashboardStats,
} from "../controllers/projectController.js";

const router = express.Router();

// All project endpoints require authentication.
router.use(protect);

// Dashboard statistics.
router.get("/dashboard/stats", getDashboardStats);

// Project collection.
router.route("/").post(createProject).get(getProjects);

// Individual project.
router
  .route("/:projectId")
  .get(getProjectById)
  .patch(updateProject)
  .delete(deleteProject);

export default router;
