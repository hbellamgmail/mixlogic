import type { TenantSecurityInput, TenantSettingsViewModel } from "@dcop/types";
import { tenantSecuritySchema } from "@dcop/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { applyValidationIssues } from "@/lib/form-utils";

interface SecurityTabProps {
  data: TenantSettingsViewModel;
  onSave: (values: TenantSecurityInput) => Promise<void>;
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

type SecurityFormValues = Pick<
  TenantSecurityInput,
  "ssoEnabled" | "mfaRequired" | "dataRetentionDays"
>;

export function SecurityTab({ data, onSave, isSaving }: SecurityTabProps) {
  const { handleSubmit, control, register, setError, watch, formState: { errors } } = useForm<SecurityFormValues>({
    resolver: zodResolver(tenantSecuritySchema) as never,
    defaultValues: {
      ssoEnabled: data.ssoEnabled,
      mfaRequired: data.mfaRequired,
      dataRetentionDays: data.dataRetentionDays,
    },
  });

  const ssoEnabled = watch("ssoEnabled");
  const hasSsoConfiguration = Boolean(data.ssoProvider && data.ssoConnectionId && data.ssoDomain);

  async function onSubmit(values: SecurityFormValues) {
    const payload: TenantSecurityInput = {
      ssoEnabled: values.ssoEnabled,
      mfaRequired: values.mfaRequired,
      dataRetentionDays: values.dataRetentionDays,
    };

    try {
      await onSave(payload);
    } catch (err) {
      applyValidationIssues(err, setError);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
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
              <Switch
                id="sso"
                checked={field.value}
                disabled={!hasSsoConfiguration && !field.value}
                onCheckedChange={(checked) => {
                  if (checked && !hasSsoConfiguration) return;
                  field.onChange(checked);
                }}
              />
            )}
          />
        </div>
        {!hasSsoConfiguration && (
          <p className="text-xs text-muted-foreground">
            Configure provider, connection, and domain first. SSO can only be enabled after setup is complete.
          </p>
        )}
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
        <div className="space-y-2">
          <Label htmlFor="dataRetentionDays">Data Retention (days)</Label>
          <Input
            id="dataRetentionDays"
            type="number"
            min={180}
            max={3650}
            {...register("dataRetentionDays", { valueAsNumber: true })}
          />
          {errors.dataRetentionDays ? (
            <p className="text-xs text-destructive">{errors.dataRetentionDays.message}</p>
          ) : (
            <p className="text-xs text-muted-foreground">180 to 3,650 days (6 months to 10 years).</p>
          )}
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
