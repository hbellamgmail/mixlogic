import { useEffect, useMemo, useState } from "react";
import { Copy, ExternalLink } from "lucide-react";

import type { CreatePlatformTenantInput, PlatformTenantDetail } from "@dcop/types";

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
  planTier: "trial",
  trialDays: 14,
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
  const [values, setValues] = useState<CreatePlatformTenantInput>(defaultValues);
  const [slugEdited, setSlugEdited] = useState(false);
  const [createdTenant, setCreatedTenant] = useState<PlatformTenantDetail | null>(null);

  useEffect(() => {
    if (!open) {
      setValues(defaultValues);
      setSlugEdited(false);
      setCreatedTenant(null);
    }
  }, [open]);

  useEffect(() => {
    if (!slugEdited) {
      setValues((current) => ({ ...current, slug: slugify(current.name) }));
    }
  }, [slugEdited, values.name]);

  const isValid = useMemo(() => {
    return values.name.trim().length > 0
      && values.slug.trim().length >= 3
      && values.ownerName.trim().length > 0
      && values.ownerEmail.trim().length > 0
      && values.timezone.trim().length > 0;
  }, [values]);

  async function handleSubmit() {
    const created = await onCreateTenant(values);
    setCreatedTenant(created);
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
          <div className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="tenant-name">Company Name</Label>
                <Input
                  id="tenant-name"
                  value={values.name}
                  onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Acme Ready Mix"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tenant-slug">Slug</Label>
                <Input
                  id="tenant-slug"
                  value={values.slug}
                  onChange={(event) => {
                    setSlugEdited(true);
                    setValues((current) => ({ ...current, slug: slugify(event.target.value) }));
                  }}
                  placeholder="acme-ready-mix"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tenant-timezone">Timezone</Label>
                <Input
                  id="tenant-timezone"
                  value={values.timezone}
                  onChange={(event) => setValues((current) => ({ ...current, timezone: event.target.value }))}
                  placeholder="America/Chicago"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="owner-name">Owner Name</Label>
                <Input
                  id="owner-name"
                  value={values.ownerName}
                  onChange={(event) => setValues((current) => ({ ...current, ownerName: event.target.value }))}
                  placeholder="Alex Walker"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="owner-email">Owner Email</Label>
                <Input
                  id="owner-email"
                  type="email"
                  value={values.ownerEmail}
                  onChange={(event) => setValues((current) => ({ ...current, ownerEmail: event.target.value }))}
                  placeholder="alex@acmereadymix.com"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="plan-tier">Plan Tier</Label>
                <Select
                  value={values.planTier ?? "trial"}
                  onValueChange={(value) => setValues((current) => ({ ...current, planTier: value as CreatePlatformTenantInput["planTier"] }))}
                >
                  <SelectTrigger id="plan-tier">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="trial">Trial</SelectItem>
                    <SelectItem value="starter">Starter</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="trial-days">Trial Days</Label>
                <Input
                  id="trial-days"
                  type="number"
                  min={1}
                  max={365}
                  value={values.trialDays ?? 14}
                  onChange={(event) => {
                    const nextValue = Number(event.target.value);
                    setValues((current) => ({
                      ...current,
                      trialDays: Number.isFinite(nextValue) ? nextValue : 14,
                    }));
                  }}
                  disabled={values.planTier !== "trial"}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="button" disabled={!isValid || isSubmitting} onClick={() => void handleSubmit()}>
                {isSubmitting ? "Creating..." : "Create Tenant"}
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
