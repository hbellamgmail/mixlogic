import type { TenantSettingsViewModel, TenantUpdateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

interface SecurityTabProps {
  data: TenantSettingsViewModel;
  onSave: (values: TenantUpdateInput) => Promise<void>;
  isSaving: boolean;
}

function ReadOnlyStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="space-y-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}

const residencyRegions = [
  { value: "us-east-1", label: "US East" },
  { value: "us-west-2", label: "US West" },
  { value: "eu-west-1", label: "EU West" },
  { value: "ca-central-1", label: "Canada Central" },
];

type SecurityFormValues = Pick<
  TenantUpdateInput,
  "ssoEnabled" | "mfaRequired" | "dataRetentionDays" | "dataResidencyRegion"
>;

export function SecurityTab({ data, onSave, isSaving }: SecurityTabProps) {
  const { handleSubmit, control, register, watch } = useForm<SecurityFormValues>({
    defaultValues: {
      ssoEnabled: data.ssoEnabled,
      mfaRequired: data.mfaRequired,
      dataRetentionDays: data.dataRetentionDays,
      dataResidencyRegion: data.dataResidencyRegion,
    },
  });

  const ssoEnabled = watch("ssoEnabled");

  return (
    <form onSubmit={handleSubmit(onSave)} className="space-y-6">
      {/* Authentication */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Authentication
        </h2>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="sso">Single Sign-On (SSO)</Label>
            <p className="text-sm text-muted-foreground">Allow users to sign in via SAML or OIDC.</p>
          </div>
          <Controller
            name="ssoEnabled"
            control={control}
            render={({ field }) => (
              <Switch id="sso" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="mfa">Multi-Factor Authentication</Label>
            <p className="text-sm text-muted-foreground">Require MFA for all users in this organization.</p>
          </div>
          <Controller
            name="mfaRequired"
            control={control}
            render={({ field }) => (
              <Switch id="mfa" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
        </div>
      </div>

      {/* SSO Configuration — read-only, shown when SSO is enabled */}
      {ssoEnabled && (
        <div className="rounded-lg border bg-card p-4 space-y-3">
          <div>
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              SSO Configuration
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Single sign-on provider details. Contact support to configure.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            <ReadOnlyStat label="SSO Provider" value={data.ssoProvider ?? "Not configured"} />
            <ReadOnlyStat label="Connection ID" value={data.ssoConnectionId ?? "Not configured"} />
            <ReadOnlyStat label="SSO Domain" value={data.ssoDomain ?? "Not configured"} />
          </div>
        </div>
      )}

      {/* Data Governance */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Data Governance
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="dataRetentionDays">Data Retention (days)</Label>
            <Input
              id="dataRetentionDays"
              type="number"
              min={180}
              max={3650}
              {...register("dataRetentionDays", { valueAsNumber: true })}
            />
            <p className="text-xs text-muted-foreground">180 to 3,650 days (6 months to 10 years).</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="dataResidencyRegion">Data Residency Region</Label>
            <Controller
              name="dataResidencyRegion"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || null)}>
                  <SelectTrigger id="dataResidencyRegion">
                    <SelectValue placeholder="Not specified" />
                  </SelectTrigger>
                  <SelectContent>
                    {residencyRegions.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
