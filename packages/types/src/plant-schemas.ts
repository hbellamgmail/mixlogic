import { z } from "zod";
import { addressSchema } from "./tenant-schemas";
import { optionalCatalogSearchSchema, optionalCatalogFilterArray } from "./price-schemas";

export const plantStatusSchema = z.enum(["online", "offline", "maintenance"]);

const timeStringSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Must be HH:mm format");

export const plantCreateSchema = z.object({
  name: z.string().min(1).max(255),
  externalId: z.string().min(1).max(100).optional(),
  areaId: z.string().min(1),
  status: plantStatusSchema,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  address: addressSchema.nullable().optional(),
  phone: z.string().max(30).nullable().optional(),
  operatingHoursStart: timeStringSchema.nullable().optional(),
  operatingHoursEnd: timeStringSchema.nullable().optional(),
  batchLaneCount: z.number().int().min(1).max(20).default(1),
  maxDailyCapacityYd: z.number().min(0).nullable().optional(),
  timezone: z.string().min(1).nullable().optional(),
  plantManagerUserId: z.string().nullable().optional(),

  // Batch panel connectivity
  batchPanelIp: z.string().ip().nullable().optional(),
  batchPanelPort: z.number().int().min(1).max(65535).nullable().optional(),
  batchPanelProtocol: z.enum(["tcp", "modbus", "api"]).nullable().optional(),
  batchPanelVendor: z.string().max(100).nullable().optional(),
  batchPanelEnabled: z.boolean().default(false),
});

export const plantUpdateSchema = plantCreateSchema.partial();

export type PlantCreateInput = z.infer<typeof plantCreateSchema>;
export type PlantUpdateInput = z.infer<typeof plantUpdateSchema>;

export const plantCatalogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  search: optionalCatalogSearchSchema,
  statuses: optionalCatalogFilterArray(plantStatusSchema),
});
export type PlantCatalogQueryInput = z.infer<typeof plantCatalogQuerySchema>;
