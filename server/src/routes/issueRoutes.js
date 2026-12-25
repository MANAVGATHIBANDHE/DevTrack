import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  createIssue,
  getIssues,
  getIssueById,
  updateIssue,
  deleteIssue,
} from "../controllers/issueController.js";

const router = express.Router();

router.use(protect);

router.route("/").post(createIssue).get(getIssues);

router
  .route("/:issueId")
  .get(getIssueById)
  .patch(updateIssue)
  .delete(deleteIssue);

export default router;
