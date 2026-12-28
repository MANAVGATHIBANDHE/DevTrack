import mongoose from "mongoose";

import Task from "../models/Task.js";
import Project from "../models/Project.js";
import { createNotification } from "../services/notificationService.js";

import {
  createTaskSchema,
  updateTaskSchema,
} from "../validators/taskValidator.js";

// Verify that a project belongs to the authenticated user.
const verifyProjectOwnership = async (projectId, ownerId) => {
  if (!mongoose.isValidObjectId(projectId)) {
    return false;
  }

  const project = await Project.findOne({
    _id: projectId,
    owner: ownerId,
  }).select("_id");

  return Boolean(project);
};

// Create a new task.
export const createTask = async (req, res, next) => {
  try {
    const result = createTaskSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const { project, ...taskData } = result.data;

    const projectExists = await verifyProjectOwnership(project, req.user._id);

    if (!projectExists) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const task = await Task.create({
      ...taskData,
      project,
      owner: req.user._id,
    });

    await createNotification({
      recipient: req.user._id,
      type: "task.created",
      title: "Task created",
      message: `Your task "${task.title}" was created successfully.`,
      resourceType: "task",
      resourceId: task._id,
    });

    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    next(error);
  }
};

// Retrieve tasks belonging to the authenticated user.
export const getTasks = async (req, res, next) => {
  try {
    const { status, priority, project, search } = req.query;

    const filter = {
      owner: req.user._id,
    };

    if (status) {
      if (!["todo", "in-progress", "done"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task status",
        });
      }

      filter.status = status;
    }

    if (priority) {
      if (!["low", "medium", "high"].includes(priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task priority",
        });
      }

      filter.priority = priority;
    }

    if (project) {
      if (!mongoose.isValidObjectId(project)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project ID",
        });
      }

      filter.project = project;
    }

    if (search) {
      const safeSearch = search.trim().slice(0, 100);

      if (safeSearch) {
        const escapedSearch = safeSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        filter.title = {
          $regex: escapedSearch,
          $options: "i",
        };
      }
    }

    const tasks = await Task.find(filter)
      .populate("project", "title status")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    next(error);
  }
};

// Retrieve one task owned by the authenticated user.
export const getTaskById = async (req, res, next) => {
  try {
    const { taskId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOne({
      _id: taskId,
      owner: req.user._id,
    }).populate("project", "title status");

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    next(error);
  }
};

// Update a task owned by the authenticated user.
export const updateTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const result = updateTaskSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // Fetch the existing task so we can detect a completion transition.
    const existingTask = await Task.findOne({
      _id: taskId,
      owner: req.user._id,
    }).select("_id title status");

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    // If the project is being changed, verify its ownership.
    if (result.data.project) {
      const projectExists = await verifyProjectOwnership(
        result.data.project,
        req.user._id,
      );

      if (!projectExists) {
        return res.status(404).json({
          success: false,
          message: "Project not found",
        });
      }
    }

    const task = await Task.findOneAndUpdate(
      {
        _id: taskId,
        owner: req.user._id,
      },
      result.data,
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).populate("project", "title status");

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    const completedNow =
      existingTask.status !== "done" && task.status === "done";

    if (completedNow) {
      await createNotification({
        recipient: req.user._id,
        type: "task.completed",
        title: "Task completed",
        message: `Your task "${task.title}" has been completed.`,
        resourceType: "task",
        resourceId: task._id,
      });
    } else {
      await createNotification({
        recipient: req.user._id,
        type: "task.updated",
        title: "Task updated",
        message: `Your task "${task.title}" was updated successfully.`,
        resourceType: "task",
        resourceId: task._id,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task updated successfully",
      task,
    });
  } catch (error) {
    next(error);
  }
};

// Delete a task owned by the authenticated user.
export const deleteTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOneAndDelete({
      _id: taskId,
      owner: req.user._id,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    await createNotification({
      recipient: req.user._id,
      type: "task.deleted",
      title: "Task deleted",
      message: `Your task "${task.title}" was deleted.`,
      resourceType: "task",
      resourceId: task._id,
    });

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
