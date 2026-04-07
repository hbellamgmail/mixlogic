import { useEffect, useMemo, useState } from "react";

import type {
  Plant,
  Role,
  TenantMemberDetailViewModel,
  UpdateMemberAccessInput,
  UpdateMemberActionInput,
} from "@dcop/types";
import { updateMemberAccessSchema } from "@dcop/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Copy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { applyValidationIssues, formatMutationError } from "@/lib/form-utils";
import { mapTenantMemberDetailToViewModel } from "@/hooks/use-tenant-members";
import { MembershipStatusBadge } from "./membership-status-badge";
import { PlantScopePicker } from "./plant-scope-picker";
import { RolePicker } from "./role-picker";

interface MemberDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  membershipId: string | null;
  roles: Role[];
  plants: Plant[];
  timezone?: string | null;
  canManagePeople: boolean;
  onCopyLoginUrl: () => void;
  onUpdateAccess: (input: UpdateMemberAccessInput) => Promise<unknown>;
  onUpdateStatus: (input: UpdateMemberActionInput) => Promise<unknown>;
  isUpdatingAccess: boolean;
  isUpdatingStatus: boolean;
}

export function MemberDetailSheet({
  open,
  onOpenChange,
  membershipId,
  roles,
  plants,
  timezone,
  canManagePeople,
  onCopyLoginUrl,
  onUpdateAccess,
  onUpdateStatus,
  isUpdatingAccess,
  isUpdatingStatus,
}: MemberDetailSheetProps) {
  const [isEditingAccess, setIsEditingAccess] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    action: UpdateMemberActionInput["action"];
    title: string;
    description: string;
    confirmLabel: string;
    successMessage: string;
  } | null>(null);
  const detailQuery = trpc.member.get.useQuery(
    { membershipId: membershipId ?? "" },
    { enabled: open && membershipId !== null },
  );

  const member: TenantMemberDetailViewModel | null = useMemo(
    () => (detailQuery.data ? mapTenantMemberDetailToViewModel(detailQuery.data, timezone) : null),
    [detailQuery.data, timezone],
  );

  const {
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<UpdateMemberAccessInput>({
    resolver: zodResolver(updateMemberAccessSchema) as never,
    defaultValues: {
      membershipId: membershipId ?? "",
      roleIds: [],
      plantAccessMode: "all",
      plantIds: [],
    },
  });

  const watchedPlantIds = watch("plantIds");

  useEffect(() => {
    if (!open) {
      setIsEditingAccess(false);
      setPendingAction(null);
      return;
    }

    if (!member) {
      return;
    }

    reset({
      membershipId: member.membershipId,
      roleIds: member.roles
        .filter((role) => !role.id.startsWith("legacy:"))
        .map((role) => role.id),
      plantAccessMode: member.plantScopeMode,
      plantIds: member.plantIds,
    });
  }, [member, open, reset]);

  async function handleAccessSubmit(values: UpdateMemberAccessInput) {
    try {
      await onUpdateAccess({
        ...values,
        plantIds: values.plantAccessMode === "selected" ? values.plantIds : [],
      });
      toast.success("Member access updated.");
      setIsEditingAccess(false);
    } catch (error) {
      applyValidationIssues(error, setError);
      toast.error("Couldn't update member access.", {
        description: formatMutationError(error),
      });
    }
  }

  async function handleStatusAction(action: UpdateMemberActionInput["action"], successMessage: string) {
    if (!membershipId) return;

    try {
      await onUpdateStatus({ membershipId, action });
      toast.success(successMessage);
      if (action === "reinvite") {
        onCopyLoginUrl();
      }
    } catch (error) {
      toast.error("Couldn't update member status.", {
        description: formatMutationError(error),
      });
    }
  }

  async function confirmPendingAction() {
    if (!pendingAction) return;
    const { action, successMessage } = pendingAction;
    setPendingAction(null);
    await handleStatusAction(action, successMessage);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Member Access</SheetTitle>
          <SheetDescription>
            Review membership status, roles, and plant scope for this tenant.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {detailQuery.isLoading && (
            <p className="text-sm text-muted-foreground">Loading member details...</p>
          )}

          {detailQuery.error && (
            <p className="text-sm text-destructive">
              Failed to load member details: {detailQuery.error.message}
            </p>
          )}

          {member && (
            <div className="space-y-6">
              <div className="rounded-lg border bg-card p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-lg font-semibold">{member.name}</p>
                    <p className="text-sm text-muted-foreground">{member.email}</p>
                  </div>
                  <MembershipStatusBadge label={member.statusLabel} tone={member.statusTone} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border bg-card p-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Invitation
                  </p>
                  <div className="mt-3 space-y-2 text-sm">
                    <p><span className="text-muted-foreground">Invited:</span> {member.invitedAtLabel}</p>
                    <p><span className="text-muted-foreground">Accepted:</span> {member.acceptedAtLabel ?? "Not yet"}</p>
                  </div>
                </div>
                <div className="rounded-lg border bg-card p-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Scope Summary
                  </p>
                  <div className="mt-3 space-y-2 text-sm">
                    <p><span className="text-muted-foreground">Roles:</span> {member.rolesLabel}</p>
                    <p><span className="text-muted-foreground">Plants:</span> {member.plantScopeLabel}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border bg-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Access
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Roles and plant scope are isolated to this tenant membership.
                    </p>
                  </div>
                  {canManagePeople && member.status !== "revoked" && (
                    <Button
                      type="button"
                      variant={isEditingAccess ? "secondary" : "outline"}
                      onClick={() => setIsEditingAccess((current) => !current)}
                    >
                      {isEditingAccess ? "Stop Editing" : "Edit Access"}
                    </Button>
                  )}
                </div>

                {isEditingAccess ? (
                  <form onSubmit={handleSubmit(handleAccessSubmit)} className="mt-4 space-y-5">
                    <Controller
                      name="roleIds"
                      control={control}
                      render={({ field }) => (
                        <RolePicker
                          roles={roles}
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isUpdatingAccess}
                          error={errors.roleIds?.message}
                        />
                      )}
                    />

                    <Controller
                      name="plantAccessMode"
                      control={control}
                      render={({ field }) => (
                        <PlantScopePicker
                          plants={plants}
                          plantAccessMode={field.value}
                          plantIds={watchedPlantIds}
                          onPlantAccessModeChange={field.onChange}
                          onPlantIdsChange={(nextPlantIds) => {
                            setValue("plantIds", nextPlantIds, { shouldValidate: true });
                          }}
                          disabled={isUpdatingAccess}
                          error={errors.plantIds?.message}
                        />
                      )}
                    />

                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsEditingAccess(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={isUpdatingAccess}>
                        {isUpdatingAccess ? "Saving..." : "Save Access"}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-4 space-y-4">
                    <div>
                      <Label>Assigned Roles</Label>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {member.roles.map((role) => (
                          <span
                            key={role.id}
                            className="rounded-full border px-3 py-1 text-xs text-muted-foreground"
                          >
                            {role.name}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label>Plant Access</Label>
                      <p className="mt-2 text-sm text-muted-foreground">{member.plantScopeLabel}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <SheetFooter className="justify-between">
          <div className="flex flex-wrap gap-2">
            {member?.status === "pending" && canManagePeople && (
              <Button type="button" variant="outline" onClick={onCopyLoginUrl}>
                <Copy className="h-4 w-4" />
                Copy Login URL
              </Button>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {canManagePeople && member?.status === "pending" && !isEditingAccess && (
              <Button
                type="button"
                variant="destructive"
                disabled={isUpdatingStatus}
                onClick={() => setPendingAction({
                  action: "revoke",
                  title: "Revoke pending invite?",
                  description: `${member.name} has not yet accepted this invite. Revoking it cancels the invite. They can be re-invited later.`,
                  confirmLabel: "Revoke invite",
                  successMessage: "Pending invite revoked.",
                })}
              >
                Revoke
              </Button>
            )}
            {canManagePeople && member?.status === "active" && !isEditingAccess && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isUpdatingStatus}
                  onClick={() => setPendingAction({
                    action: "suspend",
                    title: "Suspend this member?",
                    description: `${member.name} will lose access to this tenant immediately. You can reactivate them at any time.`,
                    confirmLabel: "Suspend member",
                    successMessage: "Member suspended.",
                  })}
                >
                  Suspend
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isUpdatingStatus}
                  onClick={() => setPendingAction({
                    action: "revoke",
                    title: "Revoke this member?",
                    description: `${member.name} will be removed from this tenant. To restore access you'll need to re-invite them.`,
                    confirmLabel: "Revoke member",
                    successMessage: "Member revoked.",
                  })}
                >
                  Revoke
                </Button>
              </>
            )}
            {canManagePeople && member?.status === "suspended" && !isEditingAccess && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isUpdatingStatus}
                  onClick={() => handleStatusAction("reactivate", "Member reactivated.")}
                >
                  Reactivate
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isUpdatingStatus}
                  onClick={() => setPendingAction({
                    action: "revoke",
                    title: "Revoke this member?",
                    description: `${member.name} is currently suspended. Revoking removes them from this tenant. To restore access you'll need to re-invite them.`,
                    confirmLabel: "Revoke member",
                    successMessage: "Member revoked.",
                  })}
                >
                  Revoke
                </Button>
              </>
            )}
            {canManagePeople && member?.status === "revoked" && !isEditingAccess && (
              <Button
                type="button"
                disabled={isUpdatingStatus}
                onClick={() => handleStatusAction("reinvite", "Membership re-opened.")}
              >
                Re-invite
              </Button>
            )}
          </div>
        </SheetFooter>
      </SheetContent>

      <Dialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{pendingAction?.title}</DialogTitle>
            <DialogDescription>{pendingAction?.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setPendingAction(null)}
              disabled={isUpdatingStatus}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => { void confirmPendingAction(); }}
              disabled={isUpdatingStatus}
            >
              {isUpdatingStatus ? "Working..." : pendingAction?.confirmLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
}
