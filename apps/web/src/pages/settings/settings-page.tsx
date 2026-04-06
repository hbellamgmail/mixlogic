import type { FeatureFlagsInput, TenantOperationsInput, TenantOrganizationInput, TenantSecurityInput } from "@dcop/types";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { formatMutationError } from "@/lib/form-utils";
import { OrganizationTab } from "./components/organization-tab";
import { OperationsTab } from "./components/operations-tab";
import { BillingTab } from "./components/billing-tab";
import { SecurityTab } from "./components/security-tab";
import { FeaturesTab } from "./components/features-tab";
import { PeopleTab } from "./components/people-tab";

export function SettingsPage() {
  const {
    tenantSettings,
    isLoading,
    error,
    updateOrganization,
    updateOperations,
    updateSecurity,
    updateFeatures,
  } = useTenantSettings();

  async function handleOrganizationSave(values: TenantOrganizationInput) {
    try {
      await updateOrganization.mutateAsync(values);
      toast.success("Organization settings saved.");
    } catch (err) {
      toast.error("Couldn't save organization settings.", {
        description: formatMutationError(err),
      });
      throw err;
    }
  }

  async function handleOperationsSave(values: TenantOperationsInput) {
    try {
      await updateOperations.mutateAsync(values);
      toast.success("Operations settings saved.");
    } catch (err) {
      toast.error("Couldn't save operations settings.", {
        description: formatMutationError(err),
      });
      throw err;
    }
  }

  async function handleSecuritySave(values: TenantSecurityInput) {
    try {
      await updateSecurity.mutateAsync(values);
      toast.success("Security settings saved.");
    } catch (err) {
      toast.error("Couldn't save security settings.", {
        description: formatMutationError(err),
      });
      throw err;
    }
  }

  async function handleFeaturesSave(values: FeatureFlagsInput) {
    try {
      await updateFeatures.mutateAsync(values);
      toast.success("Feature settings saved.");
    } catch (err) {
      toast.error("Couldn't save feature settings.", {
        description: formatMutationError(err),
      });
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage people, organization, operations, billing, and security settings.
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
          <Tabs defaultValue="people">
            <TabsList>
              <TabsTrigger value="people">People</TabsTrigger>
              <TabsTrigger value="organization">Organization</TabsTrigger>
              <TabsTrigger value="operations">Operations</TabsTrigger>
              <TabsTrigger value="billing">Billing</TabsTrigger>
              <TabsTrigger value="security">Security</TabsTrigger>
              <TabsTrigger value="features">Features</TabsTrigger>
            </TabsList>

            <TabsContent value="people">
              <PeopleTab timezone={tenantSettings.timezone} />
            </TabsContent>
            <TabsContent value="organization">
              <OrganizationTab
                data={tenantSettings}
                onSave={handleOrganizationSave}
                isSaving={updateOrganization.isPending}
              />
            </TabsContent>
            <TabsContent value="operations">
              <OperationsTab
                data={tenantSettings}
                onSave={handleOperationsSave}
                isSaving={updateOperations.isPending}
              />
            </TabsContent>
            <TabsContent value="billing">
              <BillingTab data={tenantSettings} />
            </TabsContent>
            <TabsContent value="security">
              <SecurityTab
                data={tenantSettings}
                onSave={handleSecuritySave}
                isSaving={updateSecurity.isPending}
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
