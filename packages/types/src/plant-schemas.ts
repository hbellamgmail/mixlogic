import { z } from "zod";

export const plantStatusSchema = z.enum(["online", "offline", "maintenance"]);

export const plantCreateSchema = z.object({
  name: z.string().min(1).max(255),
  externalId: z.string().min(1).max(100),
  status: plantStatusSchema,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const plantUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  externalId: z.string().min(1).max(100).optional(),
  status: plantStatusSchema.optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export type PlantCreateInput = z.infer<typeof plantCreateSchema>;
export type PlantUpdateInput = z.infer<typeof plantUpdateSchema>;
