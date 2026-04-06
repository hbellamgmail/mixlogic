import { z } from "zod";

/* ------------------------------------------------------------------ */
/*  Enum schemas                                                       */
/* ------------------------------------------------------------------ */

export const userStatusSchema = z.enum(["active", "suspended", "deactivated"]);
export const platformRoleSchema = z.enum(["member", "platform_admin", "platform_support"]);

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

export const plantAccessModeSchema = z.enum(["all", "selected"]);

export const inviteMemberSchema = z.object({
  email: z.string().email().max(320),
  name: z.string().min(1).max(255),
  roleIds: z.array(z.string().min(1)).min(1, "At least one role is required"),
  plantAccessMode: plantAccessModeSchema,
  plantIds: z.array(z.string().min(1)).default([]),
}).superRefine((value, ctx) => {
  if (value.plantAccessMode === "selected" && value.plantIds.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["plantIds"],
      message: "Select at least one plant or choose all plants.",
    });
  }
});

export const updateMemberAccessSchema = z.object({
  membershipId: z.string().min(1),
  roleIds: z.array(z.string().min(1)).min(1, "At least one role is required"),
  plantAccessMode: plantAccessModeSchema,
  plantIds: z.array(z.string().min(1)).default([]),
}).superRefine((value, ctx) => {
  if (value.plantAccessMode === "selected" && value.plantIds.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["plantIds"],
      message: "Select at least one plant or choose all plants.",
    });
  }
});

export const memberActionSchema = z.enum(["suspend", "reactivate", "revoke", "reinvite"]);

export const updateMemberActionSchema = z.object({
  membershipId: z.string().min(1),
  action: memberActionSchema,
});

/* ------------------------------------------------------------------ */
/*  Inferred types                                                     */
/* ------------------------------------------------------------------ */

export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
export type MembershipCreateInput = z.infer<typeof membershipCreateSchema>;
export type MembershipUpdateInput = z.infer<typeof membershipUpdateSchema>;
export type RoleChangeInput = z.infer<typeof roleChangeSchema>;
export type PlantAccessMode = z.infer<typeof plantAccessModeSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberAccessInput = z.infer<typeof updateMemberAccessSchema>;
export type MemberAction = z.infer<typeof memberActionSchema>;
export type UpdateMemberActionInput = z.infer<typeof updateMemberActionSchema>;
