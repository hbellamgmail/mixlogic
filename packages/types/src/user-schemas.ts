import { z } from "zod";

/* ------------------------------------------------------------------ */
/*  Enum schemas                                                       */
/* ------------------------------------------------------------------ */

export const userStatusSchema = z.enum(["active", "suspended", "deactivated"]);

export const membershipStatusSchema = z.enum(["pending", "active", "suspended", "revoked"]);

export const tenantRoleSchema = z.enum([
  "owner",
  "admin",
  "dispatcher",
  "plant_manager",
  "driver",
  "viewer",
]);

/* ------------------------------------------------------------------ */
/*  User schemas                                                       */
/* ------------------------------------------------------------------ */

export const userCreateSchema = z.object({
  email: z.string().email().max(320),
  name: z.string().min(1).max(255),
  avatarUrl: z.string().url().nullable().optional(),
  workosUserId: z.string().optional(),
});

export const userUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  status: userStatusSchema.optional(),
});

/* ------------------------------------------------------------------ */
/*  Membership schemas                                                 */
/* ------------------------------------------------------------------ */

export const membershipCreateSchema = z.object({
  userId: z.string().min(1),
  role: tenantRoleSchema,
});

export const membershipUpdateSchema = z.object({
  status: membershipStatusSchema.optional(),
});

export const roleChangeSchema = z.object({
  role: tenantRoleSchema,
});

/* ------------------------------------------------------------------ */
/*  Inferred types                                                     */
/* ------------------------------------------------------------------ */

export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
export type MembershipCreateInput = z.infer<typeof membershipCreateSchema>;
export type MembershipUpdateInput = z.infer<typeof membershipUpdateSchema>;
export type RoleChangeInput = z.infer<typeof roleChangeSchema>;
