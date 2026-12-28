import mongoose from "mongoose";

import Project from "../models/Project.js";
import { createNotification } from "../services/notificationService.js";

import {
  createProjectSchema,
  updateProjectSchema,
} from "../validators/projectValidator.js";

// Create a new project.
export const createProject = async (req, res, next) => {
  try {
    const result = createProjectSchema.safeParse(req.body);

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

    const project = await Project.create({
      ...result.data,
      owner: req.user._id,
    });

    await createNotification({
      recipient: req.user._id,
      type: "project.created",
      title: "Project created",
      message: `Your project "${project.title}" was created successfully.`,
      resourceType: "project",
      resourceId: project._id,
    });

    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      project,
    });
  } catch (error) {
    next(error);
  }
};

// Retrieve all projects belonging to the authenticated user.
export const getProjects = async (req, res, next) => {
  try {
    const { status, priority, search } = req.query;

    const filter = {
      owner: req.user._id,
    };

    if (status) {
      if (!["planning", "active", "on-hold", "completed"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project status",
        });
      }

      filter.status = status;
    }

    if (priority) {
      if (!["low", "medium", "high"].includes(priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project priority",
        });
      }

      filter.priority = priority;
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

    const projects = await Project.find(filter).sort({
      updatedAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: projects.length,
      projects,
    });
  } catch (error) {
    next(error);
  }
};

// Retrieve one project owned by the authenticated user.
export const getProjectById = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    const project = await Project.findOne({
      _id: projectId,
      owner: req.user._id,
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    return res.status(200).json({
      success: true,
      project,
    });
  } catch (error) {
    next(error);
  }
};

// Update a project owned by the authenticated user.
export const updateProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    const result = updateProjectSchema.safeParse(req.body);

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

    const existingProject = await Project.findOne({
      _id: projectId,
      owner: req.user._id,
    }).select("_id title");

    if (!existingProject) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: projectId,
        owner: req.user._id,
      },
      result.data,
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    await createNotification({
      recipient: req.user._id,
      type: "project.updated",
      title: "Project updated",
      message: `Your project "${project.title}" was updated successfully.`,
      resourceType: "project",
      resourceId: project._id,
    });

    return res.status(200).json({
      success: true,
      message: "Project updated successfully",
      project,
    });
  } catch (error) {
    next(error);
  }
};

// Delete a project owned by the authenticated user.
export const deleteProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    const project = await Project.findOneAndDelete({
      _id: projectId,
      owner: req.user._id,
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    await createNotification({
      recipient: req.user._id,
      type: "project.deleted",
      title: "Project deleted",
      message: `Your project "${project.title}" was deleted.`,
      resourceType: "project",
      resourceId: project._id,
    });

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Retrieve dashboard statistics for the authenticated user.
export const getDashboardStats = async (req, res, next) => {
  try {
    const [dashboard] = await Project.aggregate([
      {
        $match: {
          owner: req.user._id,
        },
      },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,

                totalProjects: {
                  $sum: 1,
                },

                planningProjects: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "planning"] }, 1, 0],
                  },
                },

                activeProjects: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "active"] }, 1, 0],
                  },
                },

                completedProjects: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "completed"] }, 1, 0],
                  },
                },

                onHoldProjects: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "on-hold"] }, 1, 0],
                  },
                },

                highPriorityProjects: {
                  $sum: {
                    $cond: [{ $eq: ["$priority", "high"] }, 1, 0],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
              },
            },
          ],

          recentProjects: [
            {
              $sort: {
                updatedAt: -1,
              },
            },
            {
              $limit: 5,
            },
            {
              $project: {
                title: 1,
                description: 1,
                status: 1,
                priority: 1,
                dueDate: 1,
                updatedAt: 1,
              },
            },
          ],
        },
      },
    ]);

    const summary = dashboard?.summary?.[0] || {};

    return res.status(200).json({
      success: true,

      stats: {
        totalProjects: summary.totalProjects ?? 0,
        planningProjects: summary.planningProjects ?? 0,
        activeProjects: summary.activeProjects ?? 0,
        completedProjects: summary.completedProjects ?? 0,
        onHoldProjects: summary.onHoldProjects ?? 0,
        highPriorityProjects: summary.highPriorityProjects ?? 0,
      },

      recentProjects: dashboard?.recentProjects || [],
    });
  } catch (error) {
    next(error);
  }
};
