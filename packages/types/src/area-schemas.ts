import { z } from "zod";

export const areaStatusSchema = z.enum(["active", "inactive"]);

export const areaCreateSchema = z.object({
  name: z.string().min(1).max(255),
  externalId: z.string().min(1).max(100).optional(),
  status: areaStatusSchema,
  description: z.string().max(500).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const areaUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  externalId: z.string().min(1).max(100).optional(),
  status: areaStatusSchema.optional(),
  description: z.string().max(500).nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export type AreaCreateInput = z.infer<typeof areaCreateSchema>;
export type AreaUpdateInput = z.infer<typeof areaUpdateSchema>;
