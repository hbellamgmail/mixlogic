import { useEffect, useState } from "react";

import type {
  InviteMemberInput,
  InviteMemberResult,
  Plant,
  Role,
  TenantMemberDetail,
} from "@dcop/types";
import { inviteMemberSchema } from "@dcop/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Copy, UserPlus } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { applyValidationIssues, formatMutationError } from "@/lib/form-utils";
import { MembershipStatusBadge } from "./membership-status-badge";
import { PlantScopePicker } from "./plant-scope-picker";
import { RolePicker } from "./role-picker";

const defaultValues: InviteMemberInput = {
  name: "",
  email: "",
  roleIds: [],
  plantAccessMode: "all",
  plantIds: [],
};

interface InvitePersonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: Role[];
  plants: Plant[];
  loginUrl: string;
  isLoadingOptions: boolean;
  isSubmitting: boolean;
  optionsError?: string | null;
  onInvite: (values: InviteMemberInput) => Promise<InviteMemberResult>;
  onOpenMemberDetail: (membershipId: string) => void;
  onCopyLoginUrl: () => void;
}

export function InvitePersonDialog({
  open,
  onOpenChange,
  roles,
  plants,
  loginUrl,
  isLoadingOptions,
  isSubmitting,
  optionsError,
  onInvite,
  onOpenMemberDetail,
  onCopyLoginUrl,
}: InvitePersonDialogProps) {
  const [invitedMember, setInvitedMember] = useState<TenantMemberDetail | null>(null);
  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm<InviteMemberInput>({
    resolver: zodResolver(inviteMemberSchema) as never,
    defaultValues,
  });

  const plantAccessMode = watch("plantAccessMode");
  const plantIds = watch("plantIds");
  const roleIds = watch("roleIds");

  useEffect(() => {
    if (!open) {
      setInvitedMember(null);
      reset(defaultValues);
    }
  }, [open, reset]);

  async function onSubmit(values: InviteMemberInput) {
    try {
      const result = await onInvite({
        ...values,
        plantIds: values.plantAccessMode === "selected" ? values.plantIds : [],
      });
      if (result.outcome === "existing_member") {
        toast.info("This person is already in the tenant. Opening their access panel.");
        onOpenChange(false);
        onOpenMemberDetail(result.member.membershipId);
        return;
      }

      setInvitedMember(result.member);
      toast.success("Invite created. Share the login URL manually.");
    } catch (error) {
      applyValidationIssues(error, setError);
      toast.error("Couldn't create the invite.", {
        description: formatMutationError(error),
      });
    }
  }

  function resetForAnotherInvite() {
    setInvitedMember(null);
    reset(defaultValues);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        {invitedMember ? (
          <div className="space-y-6">
            <DialogHeader>
              <DialogTitle>Invite Ready</DialogTitle>
              <DialogDescription>
                The membership is pending until the invited person signs in for the first time.
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-medium">{invitedMember.name}</p>
                  <p className="text-sm text-muted-foreground">{invitedMember.email}</p>
                </div>
                <MembershipStatusBadge label="Pending" tone="warning" />
              </div>
            </div>

            <div className="space-y-2 rounded-lg border bg-card p-4">
              <Label htmlFor="invite-login-url">Login URL</Label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Input id="invite-login-url" value={loginUrl} readOnly />
                <Button type="button" variant="outline" onClick={onCopyLoginUrl}>
                  <Copy className="h-4 w-4" />
                  Copy URL
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Share this login URL manually with the invited person.
              </p>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={resetForAnotherInvite}>
                Invite Another
              </Button>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <DialogHeader>
              <DialogTitle>Invite Person</DialogTitle>
              <DialogDescription>
                Create a pending membership, then copy the login URL and share it manually.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="invite-name">Full Name</Label>
                <Input id="invite-name" {...register("name")} />
                {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-email">Email</Label>
                <Input id="invite-email" type="email" {...register("email")} />
                {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Roles</Label>
              <Controller
                name="roleIds"
                control={control}
                render={({ field }) => (
                  <RolePicker
                    roles={roles}
                    value={field.value}
                    onChange={field.onChange}
                    disabled={isLoadingOptions || isSubmitting}
                    error={errors.roleIds?.message}
                  />
                )}
              />
            </div>

            <div className="space-y-2">
              <Controller
                name="plantAccessMode"
                control={control}
                render={({ field }) => (
                  <PlantScopePicker
                    plants={plants}
                    plantAccessMode={field.value}
                    plantIds={plantIds}
                    onPlantAccessModeChange={field.onChange}
                    onPlantIdsChange={(nextPlantIds) => {
                      setValue("plantIds", nextPlantIds, { shouldValidate: true });
                    }}
                    disabled={isLoadingOptions || isSubmitting}
                    error={errors.plantIds?.message}
                  />
                )}
              />
            </div>

            {optionsError && (
              <p className="text-sm text-muted-foreground">{optionsError}</p>
            )}

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                <UserPlus className="h-4 w-4" />
                {isSubmitting ? "Creating invite..." : "Create Invite"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
