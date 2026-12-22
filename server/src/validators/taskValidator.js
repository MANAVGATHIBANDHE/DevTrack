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

const taskFields = {
  title: z
    .string()
    .trim()
    .min(3, "Task title must contain at least 3 characters")
    .max(100, "Task title cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .max(2000, "Description cannot exceed 2000 characters"),

  status: z.enum(["todo", "in-progress", "done"]),

  priority: z.enum(["low", "medium", "high"]),

  dueDate: dateSchema.nullable(),

  project: z.string().regex(/^[a-f\d]{24}$/i, "Invalid project ID"),
};

export const createTaskSchema = z.object({
  title: taskFields.title,
  description: taskFields.description.optional(),
  status: taskFields.status.optional(),
  priority: taskFields.priority.optional(),
  dueDate: taskFields.dueDate.optional(),
  project: taskFields.project,
});

export const updateTaskSchema = z
  .object({
    title: taskFields.title.optional(),
    description: taskFields.description.optional(),
    status: taskFields.status.optional(),
    priority: taskFields.priority.optional(),
    dueDate: taskFields.dueDate.optional(),
    project: taskFields.project.optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required for an update",
  );
