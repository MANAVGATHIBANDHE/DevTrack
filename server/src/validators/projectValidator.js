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

const projectFields = {
  title: z
    .string()
    .trim()
    .min(3, "Project title must contain at least 3 characters")
    .max(100, "Project title cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .max(2000, "Description cannot exceed 2000 characters"),

  status: z.enum(["planning", "active", "on-hold", "completed"]),

  priority: z.enum(["low", "medium", "high"]),

  dueDate: dateSchema.nullable(),
};

export const createProjectSchema = z.object({
  title: projectFields.title,
  description: projectFields.description.optional(),
  status: projectFields.status.optional(),
  priority: projectFields.priority.optional(),
  dueDate: projectFields.dueDate.optional(),
});

export const updateProjectSchema = z
  .object({
    title: projectFields.title.optional(),
    description: projectFields.description.optional(),
    status: projectFields.status.optional(),
    priority: projectFields.priority.optional(),
    dueDate: projectFields.dueDate.optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required for an update",
  );
