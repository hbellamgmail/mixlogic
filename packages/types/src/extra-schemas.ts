import { z } from "zod";

export const extraTypeSchema = z.enum(["surcharge", "fee", "service"]);

export const extraCalcMethodSchema = z.enum([
  "flat",
  "per_yd",
  "per_yd_under",
  "per_minute",
  "per_mile",
  "multiplier",
  "percentage",
]);

export const extraTriggerSchema = z.enum([
  "manual",
  "auto_quantity",
  "auto_schedule",
  "auto_duration",
  "auto_distance",
]);

export const extraCreateSchema = z.object({
  externalId: z.string().min(1).max(100).optional(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(255),
  extraType: extraTypeSchema,
  status: z.enum(["active", "inactive"]).default("active"),
  calcMethod: extraCalcMethodSchema,
  calcRate: z.number().min(0),
  calcThreshold: z.number().min(0).nullable().optional(),
  trigger: extraTriggerSchema,
  appliesOnDays: z.array(z.number().int().min(0).max(6)).nullable().optional(),
  appliesAfterHour: z.number().int().min(0).max(23).nullable().optional(),
  appliesBeforeHour: z.number().int().min(0).max(23).nullable().optional(),
  waivable: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export const extraUpdateSchema = extraCreateSchema.partial();

export type ExtraCreateInput = z.infer<typeof extraCreateSchema>;
export type ExtraUpdateInput = z.infer<typeof extraUpdateSchema>;
