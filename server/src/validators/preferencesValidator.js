import { z } from "zod";

export const updatePreferencesSchema = z
  .object({
    theme: z.enum(["system", "light", "dark"]).optional(),

    notifications: z
      .object({
        enabled: z.boolean().optional(),
        projects: z.boolean().optional(),
        tasks: z.boolean().optional(),
        issues: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine(
    (data) => data.theme !== undefined || data.notifications !== undefined,
    {
      message: "At least one preference must be provided",
    },
  )
  .refine(
    (data) => !data.notifications || Object.keys(data.notifications).length > 0,
    {
      message: "At least one notification preference must be provided",
    },
  );
