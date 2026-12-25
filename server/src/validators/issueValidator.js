import { z } from "zod";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);

    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "Enter a valid calendar date");

const issueFields = {
  title: z
    .string()
    .trim()
    .min(3, "Issue title must contain at least 3 characters")
    .max(100, "Issue title cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .max(2000, "Description cannot exceed 2000 characters"),

  status: z.enum(["open", "in-progress", "resolved", "closed"]),

  priority: z.enum(["low", "medium", "high", "critical"]),

  dueDate: dateSchema.nullable(),

  project: z.string().regex(/^[a-f\d]{24}$/i, "Invalid project ID"),
};

export const createIssueSchema = z.object({
  title: issueFields.title,
  description: issueFields.description.optional(),
  status: issueFields.status.optional(),
  priority: issueFields.priority.optional(),
  dueDate: issueFields.dueDate.optional(),
  project: issueFields.project,
});

export const updateIssueSchema = z
  .object({
    title: issueFields.title.optional(),
    description: issueFields.description.optional(),
    status: issueFields.status.optional(),
    priority: issueFields.priority.optional(),
    dueDate: issueFields.dueDate.optional(),
    project: issueFields.project.optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required for an update",
  );
