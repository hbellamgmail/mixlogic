import type { TenantSettingsViewModel, TenantUpdateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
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

export function SecurityTab({ data, onSave, isSaving }: SecurityTabProps) {
  const { handleSubmit, control } = useForm<Pick<TenantUpdateInput, "ssoEnabled" | "mfaRequired">>({
    defaultValues: {
      ssoEnabled: data.ssoEnabled,
      mfaRequired: data.mfaRequired,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSave)} className="space-y-6">
      {/* Authentication */}
      <Card>
        <CardHeader>
          <CardTitle>Authentication</CardTitle>
          <CardDescription>Single sign-on and multi-factor authentication settings.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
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
        </CardContent>
      </Card>

      {/* Data */}
      <Card>
        <CardHeader>
          <CardTitle>Data Governance</CardTitle>
          <CardDescription>Data retention and residency policies.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 sm:grid-cols-2">
            <ReadOnlyStat
              label="Data Retention"
              value={`${Math.round(data.dataRetentionDays / 365)} years (${data.dataRetentionDays} days)`}
            />
            <ReadOnlyStat
              label="Data Residency Region"
              value={data.dataResidencyRegion ?? "Not specified"}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
