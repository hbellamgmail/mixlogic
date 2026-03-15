import type { TenantSettingsViewModel, FeatureFlagsInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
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

export function FeaturesTab({ data, onSave, isSaving }: FeaturesTabProps) {
  const { handleSubmit, control } = useForm<FeatureFlagsInput>({
    defaultValues: data.features,
  });

  return (
    <form onSubmit={handleSubmit(onSave)} className="space-y-6">
      <div className="rounded-lg border bg-card p-4 space-y-6">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Feature Modules
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Enable or disable product modules for your organization.</p>
        </div>
        {featureDefinitions.map((feat) => (
          <div key={feat.key} className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor={feat.key}>{feat.label}</Label>
              <p className="text-sm text-muted-foreground">{feat.description}</p>
            </div>
            <Controller
              name={feat.key}
              control={control}
              render={({ field }) => (
                <Switch
                  id={feat.key}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
