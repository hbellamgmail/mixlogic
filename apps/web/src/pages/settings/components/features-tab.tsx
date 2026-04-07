import type { TenantSettingsViewModel, FeatureFlagsInput, PlanTier } from "@dcop/types";
import { FEATURE_TIER_REQUIREMENTS, TIER_RANK, featureFlagsSchema } from "@dcop/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

interface FeaturesTabProps {
  data: TenantSettingsViewModel;
  onSave: (values: FeatureFlagsInput) => Promise<void>;
  isSaving: boolean;
}

const featureDefinitions: {
  key: keyof FeatureFlagsInput;
  label: string;
  description: string;
}[] = [
  { key: "qcModule", label: "QC Module", description: "Quality control inspections and test tracking." },
  { key: "gpsTracking", label: "GPS Tracking", description: "Real-time truck location and route monitoring." },
  { key: "creditCheck", label: "Credit Check", description: "Customer credit verification before dispatch." },
  { key: "driverHos", label: "Driver HOS", description: "Hours-of-service tracking and DOT compliance alerts." },
  { key: "asphaltModule", label: "Asphalt Module", description: "Asphalt-specific dispatch and scheduling workflows." },
  { key: "pumpScheduling", label: "Pump Scheduling", description: "Concrete pump truck scheduling and coordination." },
  { key: "customerPortal", label: "Customer Portal", description: "Self-service portal for customers to track deliveries." },
  { key: "advancedAnalytics", label: "Advanced Analytics", description: "Enhanced dashboards, reports, and trend analysis." },
];

function tierLabel(tier: PlanTier): string {
  return tier.charAt(0).toUpperCase() + tier.slice(1);
}

export function FeaturesTab({ data, onSave, isSaving }: FeaturesTabProps) {
  const { handleSubmit, control } = useForm<FeatureFlagsInput>({
    resolver: zodResolver(featureFlagsSchema) as never,
    defaultValues: data.features,
  });

  const tenantTier = data.planTier as PlanTier;
  const tenantRank = TIER_RANK[tenantTier];

  return (
    <form onSubmit={handleSubmit(onSave)} className="space-y-6">
      <div className="rounded-lg border bg-card p-4 space-y-6">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Feature Modules
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Enable or disable product modules for your organization. Modules above your current plan tier
            ({tierLabel(tenantTier)}) are locked.
          </p>
        </div>
        {featureDefinitions.map((feat) => {
          const requiredTier = FEATURE_TIER_REQUIREMENTS[feat.key];
          const isAvailable = TIER_RANK[requiredTier] <= tenantRank;
          return (
            <div key={feat.key} className="flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Label htmlFor={feat.key}>{feat.label}</Label>
                  {!isAvailable && (
                    <Badge variant="secondary" className="text-[10px]">
                      Requires {tierLabel(requiredTier)}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{feat.description}</p>
              </div>
              <Controller
                name={feat.key}
                control={control}
                render={({ field }) => (
                  <Switch
                    id={feat.key}
                    checked={field.value}
                    disabled={!isAvailable}
                    onCheckedChange={(checked) => {
                      if (!isAvailable && checked) return;
                      field.onChange(checked);
                    }}
                  />
                )}
              />
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
