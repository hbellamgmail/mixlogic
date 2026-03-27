import { z } from "zod";
import { optionalCatalogSearchSchema, optionalCatalogFilterArray } from "./price-schemas";

export const workerTypeSchema = z.enum(["driver", "maintenance", "support", "yard"]);

export const workerStatusSchema = z.enum(["active", "inactive", "on_leave"]);

export const payRateTypeSchema = z.enum(["hourly", "per_load", "salary"]);

export const workerCreateSchema = z.object({
  // Identity (required)
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  externalId: z.string().min(1).max(100).optional(),
  workerType: workerTypeSchema,
  status: workerStatusSchema,

  // Contact (optional)
  phone: z.string().max(20).nullable().optional(),
  email: z.string().email().max(255).nullable().optional(),

  // Emergency Contact
  emergencyContactName: z.string().max(200).nullable().optional(),
  emergencyContactPhone: z.string().max(20).nullable().optional(),

  // License & Compliance (nullable — only for drivers)
  cdlNumber: z.string().max(50).nullable().optional(),
  cdlExpiry: z.coerce.date().nullable().optional(),
  medicalCertExpiry: z.coerce.date().nullable().optional(),

  // Assignment
  homePlantId: z.string().min(1),
  defaultStartTime: z.string().regex(/^\d{2}:\d{2}$/).default("05:00"),

  // HOS (nullable — only for drivers)
  hoursDailyLimit: z.number().min(0).max(24).nullable().optional(),
  hoursWeeklyLimit: z.number().min(0).max(168).nullable().optional(),
  hoursUsedToday: z.number().min(0).nullable().optional(),
  hoursUsedThisWeek: z.number().min(0).nullable().optional(),

  // Pay & Payroll
  payRateType: payRateTypeSchema.default("hourly"),
  payRate: z.number().min(0).default(0),
  payrollId: z.string().max(100).nullable().optional(),
  payrollSystem: z.string().max(100).nullable().optional(),

  // Employment
  hireDate: z.coerce.date().nullable().optional(),

  // Certifications (JSON array)
  certifications: z.array(z.string()).default([]),
});

export const workerUpdateSchema = workerCreateSchema.partial();

export type WorkerCreateInput = z.infer<typeof workerCreateSchema>;
export type WorkerUpdateInput = z.infer<typeof workerUpdateSchema>;

export const workerCatalogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  search: optionalCatalogSearchSchema,
  workerTypes: optionalCatalogFilterArray(workerTypeSchema),
  statuses: optionalCatalogFilterArray(workerStatusSchema),
});
export type WorkerCatalogQueryInput = z.infer<typeof workerCatalogQuerySchema>;
