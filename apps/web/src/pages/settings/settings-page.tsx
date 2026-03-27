import type { FeatureFlagsInput, OperationalDefaultsInput, TenantUpdateInput } from "@dcop/types";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { OrganizationTab } from "./components/organization-tab";
import { OperationsTab } from "./components/operations-tab";
import { BillingTab } from "./components/billing-tab";
import { SecurityTab } from "./components/security-tab";
import { FeaturesTab } from "./components/features-tab";

export function SettingsPage() {
  const {
    tenantSettings,
    isLoading,
    error,
    updateTenant,
    updateOperationalDefaults,
    updateFeatures,
  } = useTenantSettings();

  async function handleOrganizationSave(values: TenantUpdateInput) {
    try {
      await updateTenant.mutateAsync(values);
      toast.success("Organization settings saved.");
    } catch (err) {
      toast.error("Failed to save organization settings.", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  async function handleOperationsSave(regional: TenantUpdateInput, defaults: OperationalDefaultsInput) {
    try {
      await Promise.all([
        updateTenant.mutateAsync(regional),
        updateOperationalDefaults.mutateAsync(defaults),
      ]);
      toast.success("Operations settings saved.");
    } catch (err) {
      toast.error("Failed to save operations settings.", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  async function handleSecuritySave(values: TenantUpdateInput) {
    try {
      await updateTenant.mutateAsync(values);
      toast.success("Security settings saved.");
    } catch (err) {
      toast.error("Failed to save security settings.", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  async function handleFeaturesSave(values: FeatureFlagsInput) {
    try {
      await updateFeatures.mutateAsync(values);
      toast.success("Feature settings saved.");
    } catch (err) {
      toast.error("Failed to save feature settings.", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your organization, operations, billing, and security settings.
          </p>
        </div>

        {isLoading && (
          <p className="text-sm text-muted-foreground">Loading settings...</p>
        )}

        {error && (
          <p className="text-sm text-destructive">
            Failed to load settings: {error.message}
          </p>
        )}

        {tenantSettings && (
          <Tabs defaultValue="organization">
            <TabsList>
              <TabsTrigger value="organization">Organization</TabsTrigger>
              <TabsTrigger value="operations">Operations</TabsTrigger>
              <TabsTrigger value="billing">Billing</TabsTrigger>
              <TabsTrigger value="security">Security</TabsTrigger>
              <TabsTrigger value="features">Features</TabsTrigger>
            </TabsList>

            <TabsContent value="organization">
              <OrganizationTab
                data={tenantSettings}
                onSave={handleOrganizationSave}
                isSaving={updateTenant.isPending}
              />
            </TabsContent>
            <TabsContent value="operations">
              <OperationsTab
                data={tenantSettings}
                onSave={handleOperationsSave}
                isSaving={updateTenant.isPending || updateOperationalDefaults.isPending}
              />
            </TabsContent>
            <TabsContent value="billing">
              <BillingTab data={tenantSettings} />
            </TabsContent>
            <TabsContent value="security">
              <SecurityTab
                data={tenantSettings}
                onSave={handleSecuritySave}
                isSaving={updateTenant.isPending}
              />
            </TabsContent>
            <TabsContent value="features">
              <FeaturesTab
                data={tenantSettings}
                onSave={handleFeaturesSave}
                isSaving={updateFeatures.isPending}
              />
            </TabsContent>
          </Tabs>
        )}
      </div>
    </AppShell>
  );
}
