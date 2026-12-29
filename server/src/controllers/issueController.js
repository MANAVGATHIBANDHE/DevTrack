import mongoose from "mongoose";

import Issue from "../models/Issue.js";
import Project from "../models/Project.js";
import { createNotification } from "../services/notificationService.js";

import {
  createIssueSchema,
  updateIssueSchema,
} from "../validators/issueValidator.js";

const allowedStatuses = ["open", "in-progress", "resolved", "closed"];
const allowedPriorities = ["low", "medium", "high", "critical"];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isValidId = (id) => mongoose.isValidObjectId(id);

const verifyProjectOwnership = async (projectId, ownerId) => {
  if (!isValidId(projectId)) {
    return false;
  }

  const project = await Project.findOne({
    _id: projectId,
    owner: ownerId,
  }).select("_id");

  return Boolean(project);
};

// Create a new issue.
export const createIssue = async (req, res, next) => {
  try {
    const result = createIssueSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.flatten(),
      });
    }

    const ownsProject = await verifyProjectOwnership(
      result.data.project,
      req.user._id,
    );

    if (!ownsProject) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const issue = await Issue.create({
      ...result.data,
      owner: req.user._id,
    });

    await createNotification({
      recipient: req.user._id,
      type: "issue.created",
      title: "Issue created",
      message: `Your issue "${issue.title}" was created successfully.`,
      resourceType: "issue",
      resourceId: issue._id,
    });

    const populatedIssue = await Issue.findById(issue._id).populate(
      "project",
      "title status",
    );

    return res.status(201).json({
      success: true,
      message: "Issue created successfully",
      issue: populatedIssue,
    });
  } catch (error) {
    next(error);
  }
};

// Retrieve issues belonging to the authenticated user.
export const getIssues = async (req, res, next) => {
  try {
    const { status, priority, project, search } = req.query;

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue status",
      });
    }

    if (priority && !allowedPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue priority",
      });
    }

    if (project && !isValidId(project)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    const filter = { owner: req.user._id };

    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (project) filter.project = project;

    if (search && search.trim()) {
      filter.title = {
        $regex: escapeRegex(search.trim()),
        $options: "i",
      };
    }

    const issues = await Issue.find(filter)
      .populate("project", "title status")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: issues.length,
      issues,
    });
  } catch (error) {
    next(error);
  }
};

// Retrieve one issue owned by the authenticated user.
export const getIssueById = async (req, res, next) => {
  try {
    const { issueId } = req.params;

    if (!isValidId(issueId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue ID",
      });
    }

    const issue = await Issue.findOne({
      _id: issueId,
      owner: req.user._id,
    }).populate("project", "title status");

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    return res.status(200).json({
      success: true,
      issue,
    });
  } catch (error) {
    next(error);
  }
};

// Update an issue owned by the authenticated user.
export const updateIssue = async (req, res, next) => {
  try {
    const { issueId } = req.params;

    if (!isValidId(issueId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue ID",
      });
    }

    const result = updateIssueSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.flatten(),
      });
    }

    const existingIssue = await Issue.findOne({
      _id: issueId,
      owner: req.user._id,
    });

    if (!existingIssue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    if (result.data.project) {
      const ownsProject = await verifyProjectOwnership(
        result.data.project,
        req.user._id,
      );

      if (!ownsProject) {
        return res.status(404).json({
          success: false,
          message: "Project not found",
        });
      }
    }

    const issue = await Issue.findOneAndUpdate(
      {
        _id: issueId,
        owner: req.user._id,
      },
      result.data,
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).populate("project", "title status");

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    const resolvedNow =
      existingIssue.status !== "resolved" && issue.status === "resolved";

    if (resolvedNow) {
      await createNotification({
        recipient: req.user._id,
        type: "issue.resolved",
        title: "Issue resolved",
        message: `Your issue "${issue.title}" has been resolved.`,
        resourceType: "issue",
        resourceId: issue._id,
      });
    } else {
      await createNotification({
        recipient: req.user._id,
        type: "issue.updated",
        title: "Issue updated",
        message: `Your issue "${issue.title}" was updated successfully.`,
        resourceType: "issue",
        resourceId: issue._id,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Issue updated successfully",
      issue,
    });
  } catch (error) {
    next(error);
  }
};

// Delete an issue owned by the authenticated user.
export const deleteIssue = async (req, res, next) => {
  try {
    const { issueId } = req.params;

    if (!isValidId(issueId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue ID",
      });
    }

    const issue = await Issue.findOneAndDelete({
      _id: issueId,
      owner: req.user._id,
    });

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    await createNotification({
      recipient: req.user._id,
      type: "issue.deleted",
      title: "Issue deleted",
      message: `Your issue "${issue.title}" was deleted.`,
      resourceType: "issue",
      resourceId: issue._id,
    });

    return res.status(200).json({
      success: true,
      message: "Issue deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
