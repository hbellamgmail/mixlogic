import { z } from "zod";
import { optionalCatalogSearchSchema, optionalCatalogFilterArray } from "./price-schemas";

export const truckStatusSchema = z.enum([
  "at_plant", "loading", "en_route", "at_site",
  "returning", "idle", "down",
]);

export const truckTypeSchema = z.enum([
  "rear_discharge", "front_discharge", "volumetric",
  "mini_batch", "pump", "dump",
]);

export const transmissionTypeSchema = z.enum(["manual", "automatic", "amt"]);

export const fuelTypeSchema = z.enum(["diesel", "natural_gas", "electric", "hybrid"]);

export const truckAssignmentTypeSchema = z.enum(["dedicated", "float", "leased"]);

export const truckOwnershipTypeSchema = z.enum(["owned", "leased", "rented", "owner_operator"]);

export const truckCreateSchema = z.object({
  // Identity (required)
  name: z.string().min(1).max(255),
  externalId: z.string().min(1).max(100).optional(),
  truckNumber: z.string().min(1).max(20),
  status: truckStatusSchema,

  // Vehicle specs (required core + optional detail)
  truckType: truckTypeSchema,
  drumCapacityYd: z.number().min(0).max(20),
  chassisMake: z.string().max(100).nullable().optional(),
  chassisModel: z.string().max(100).nullable().optional(),
  chassisYear: z.number().int().min(1980).max(2040).nullable().optional(),
  axleCount: z.number().int().min(2).max(10).nullable().optional(),
  gvwrLbs: z.number().int().min(10000).max(100000).nullable().optional(),
  tareLbs: z.number().int().min(5000).max(60000).nullable().optional(),
  transmissionType: transmissionTypeSchema.nullable().optional(),
  fuelType: fuelTypeSchema.nullable().optional(),

  // Registration
  vin: z.string().max(17).nullable().optional(),
  licensePlate: z.string().max(20).nullable().optional(),
  licensePlateState: z.string().max(5).nullable().optional(),
  registrationExpiry: z.coerce.date().nullable().optional(),

  // Assignment (required plant + defaults)
  homePlantId: z.string().min(1),
  driverId: z.string().nullable().optional(),
  assignmentType: truckAssignmentTypeSchema.default("dedicated"),
  currentPlantId: z.string().nullable().optional(),
  ownershipType: truckOwnershipTypeSchema.default("owned"),

  // Telematics
  gpsDeviceId: z.string().max(100).nullable().optional(),
  gpsProvider: z.string().max(100).nullable().optional(),
  eldDeviceId: z.string().max(100).nullable().optional(),

  // Compliance
  dotInspectionExpiry: z.coerce.date().nullable().optional(),
  insuranceExpiry: z.coerce.date().nullable().optional(),
  insuranceCarrier: z.string().max(255).nullable().optional(),

  // Maintenance
  lastPreventiveMaintenanceDate: z.coerce.date().nullable().optional(),
  nextPreventiveMaintenanceMiles: z.number().int().min(0).nullable().optional(),
  odometer: z.number().int().min(0).nullable().optional(),
  engineHours: z.number().min(0).nullable().optional(),

  // Financial
  hourlyOperatingCost: z.number().min(0).nullable().optional(),
});

export const truckUpdateSchema = truckCreateSchema.partial();

export type TruckCreateInput = z.infer<typeof truckCreateSchema>;
export type TruckUpdateInput = z.infer<typeof truckUpdateSchema>;

/* ------------------------------------------------------------------ */
/*  Truck catalog query schema (server-side pagination)                */
/* ------------------------------------------------------------------ */

export const truckCatalogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  search: optionalCatalogSearchSchema,
  statuses: optionalCatalogFilterArray(truckStatusSchema),
  truckTypes: optionalCatalogFilterArray(truckTypeSchema),
});

export type TruckCatalogQueryInput = z.infer<typeof truckCatalogQuerySchema>;

/**
 * Preventive-maintenance "due soon" threshold in miles. Shared by the fleet
 * summary (server) and the per-row PM status (client) so they never drift.
 */
export const FLEET_PM_DUE_SOON_MILES = 500;
