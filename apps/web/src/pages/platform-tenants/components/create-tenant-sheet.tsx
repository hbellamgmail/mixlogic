import { useEffect, useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import type { CreatePlatformTenantInput, PlatformTenantDetail } from "@dcop/types";
import { createPlatformTenantSchema, SUPPORTED_TIMEZONES } from "@dcop/types";

import { PlatformTenantStatusBadge } from "@/components/platform-tenant-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { applyValidationIssues } from "@/lib/form-utils";

interface CreateTenantSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting: boolean;
  loginUrl: string;
  onCreateTenant: (input: CreatePlatformTenantInput) => Promise<PlatformTenantDetail>;
  onOpenTenant: (tenantId: string) => void;
  onCopyLoginUrl: () => void;
}

const defaultValues: CreatePlatformTenantInput = {
  name: "",
  slug: "",
  timezone: "America/Chicago",
  ownerName: "",
  ownerEmail: "",
};

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function CreateTenantSheet({
  open,
  onOpenChange,
  isSubmitting,
  loginUrl,
  onCreateTenant,
  onOpenTenant,
  onCopyLoginUrl,
}: CreateTenantSheetProps) {
  const [slugEdited, setSlugEdited] = useState(false);
  const [createdTenant, setCreatedTenant] = useState<PlatformTenantDetail | null>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm<CreatePlatformTenantInput>({
    resolver: zodResolver(createPlatformTenantSchema) as never,
    defaultValues,
  });

  const nameValue = watch("name");

  // Reset the form and result view whenever the sheet closes.
  useEffect(() => {
    if (!open) {
      reset(defaultValues);
      setSlugEdited(false);
      setCreatedTenant(null);
    }
  }, [open, reset]);

  // Auto-derive the slug from the company name until the user edits it directly.
  useEffect(() => {
    if (!slugEdited) {
      setValue("slug", slugify(nameValue ?? ""));
    }
  }, [nameValue, slugEdited, setValue]);

  async function onSubmit(values: CreatePlatformTenantInput) {
    try {
      const created = await onCreateTenant(values);
      setCreatedTenant(created);
    } catch (err) {
      // Parent surfaces the toast; map any field-level issues onto the inputs.
      applyValidationIssues(err, setError);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{createdTenant ? "Tenant Created" : "Create Tenant"}</SheetTitle>
          <SheetDescription>
            {createdTenant
              ? "Share the login URL with the owner to complete first sign-in."
              : "Create a tenant, seed the default roles, and prepare the first owner invite for manual sharing."}
          </SheetDescription>
        </SheetHeader>

        {createdTenant ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-lg border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-base font-semibold">{createdTenant.tenant.name}</p>
                  <p className="text-sm text-muted-foreground">
                    Owner: {createdTenant.owner?.name ?? "Unassigned"} ({createdTenant.owner?.email ?? "No email"})
                  </p>
                </div>
                <PlatformTenantStatusBadge label="Pending owner invite" tone="warning" />
              </div>
            </div>

            <div className="rounded-lg border border-dashed p-4">
              <p className="text-sm font-medium">Login URL</p>
              <p className="mt-1 break-all text-sm text-muted-foreground">{loginUrl}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Share this login URL manually with the owner to complete first sign-in.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={onCopyLoginUrl}>
                <Copy className="mr-2 h-4 w-4" />
                Copy Login URL
              </Button>
              <Button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onOpenTenant(createdTenant.tenant.id);
                }}
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                Open Tenant
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit as never)} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="tenant-name">Company Name</Label>
                <Input id="tenant-name" {...register("name")} placeholder="Acme Ready Mix" />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="tenant-slug">Slug</Label>
                <Controller
                  name="slug"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="tenant-slug"
                      value={field.value}
                      onChange={(event) => {
                        setSlugEdited(true);
                        field.onChange(slugify(event.target.value));
                      }}
                      placeholder="acme-ready-mix"
                    />
                  )}
                />
                {errors.slug && <p className="text-xs text-destructive">{errors.slug.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="tenant-timezone">Timezone</Label>
                <Controller
                  name="timezone"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="tenant-timezone">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SUPPORTED_TIMEZONES.map((tz) => (
                          <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.timezone && <p className="text-xs text-destructive">{errors.timezone.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="owner-name">Owner Name</Label>
                <Input id="owner-name" {...register("ownerName")} placeholder="Alex Walker" />
                {errors.ownerName && <p className="text-xs text-destructive">{errors.ownerName.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="owner-email">Owner Email</Label>
                <Input id="owner-email" type="email" {...register("ownerEmail")} placeholder="alex@acmereadymix.com" />
                {errors.ownerEmail && <p className="text-xs text-destructive">{errors.ownerEmail.message}</p>}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create Tenant"}
              </Button>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
