import type { TenantSettingsViewModel, TenantUpdateInput, OperationalDefaultsInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

interface OperationsTabProps {
  data: TenantSettingsViewModel;
  onSave: (regional: TenantUpdateInput, defaults: OperationalDefaultsInput) => Promise<void>;
  isSaving: boolean;
}

interface OperationsFormValues {
  timezone: string;
  unitSystem: string;
  locale: string;
  currency: string;
  fiscalYearStartMonth: number;
  dispatchMode: string;
  copilotConfidenceThreshold: number;
  operationalDefaults: OperationalDefaultsInput;
}

const timezones = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu",
];

const unitSystems = [
  { value: "imperial", label: "Imperial (yd\u00B3, mi, \u00B0F)" },
  { value: "metric", label: "Metric (m\u00B3, km, \u00B0C)" },
];

const dispatchModes = [
  { value: "manual", label: "Manual" },
  { value: "copilot_suggest", label: "Copilot Suggest" },
  { value: "copilot_auto", label: "Copilot Auto" },
];

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function OperationsTab({ data, onSave, isSaving }: OperationsTabProps) {
  const { register, handleSubmit, control } = useForm<OperationsFormValues>({
    defaultValues: {
      timezone: data.timezone,
      unitSystem: data.unitSystem,
      locale: data.locale,
      currency: data.currency,
      fiscalYearStartMonth: data.fiscalYearStartMonth,
      dispatchMode: data.dispatchMode,
      copilotConfidenceThreshold: data.copilotConfidenceThreshold,
      operationalDefaults: data.operationalDefaults,
    },
  });

  async function onSubmit(values: OperationsFormValues) {
    const { operationalDefaults, ...regional } = values;
    await onSave(
      {
        timezone: regional.timezone,
        unitSystem: regional.unitSystem as TenantUpdateInput["unitSystem"],
        locale: regional.locale,
        currency: regional.currency,
        fiscalYearStartMonth: regional.fiscalYearStartMonth,
        dispatchMode: regional.dispatchMode as TenantUpdateInput["dispatchMode"],
        copilotConfidenceThreshold: regional.copilotConfidenceThreshold,
      },
      operationalDefaults,
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Regional */}
      <Card>
        <CardHeader>
          <CardTitle>Regional Settings</CardTitle>
          <CardDescription>Timezone, units, locale, and fiscal year.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="timezone">Timezone</Label>
              <Controller
                name="timezone"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="timezone">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {timezones.map((tz) => (
                        <SelectItem key={tz} value={tz}>{tz.replace("_", " ")}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="unitSystem">Unit System</Label>
              <Controller
                name="unitSystem"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="unitSystem">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {unitSystems.map((u) => (
                        <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="locale">Locale</Label>
              <Input id="locale" {...register("locale")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency">Currency</Label>
              <Input id="currency" {...register("currency")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fiscalMonth">Fiscal Year Start</Label>
              <Controller
                name="fiscalYearStartMonth"
                control={control}
                render={({ field }) => (
                  <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                    <SelectTrigger id="fiscalMonth">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {months.map((m, i) => (
                        <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Dispatch */}
      <Card>
        <CardHeader>
          <CardTitle>Dispatch Configuration</CardTitle>
          <CardDescription>AI copilot mode and confidence settings.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="dispatchMode">Dispatch Mode</Label>
              <Controller
                name="dispatchMode"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="dispatchMode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {dispatchModes.map((m) => (
                        <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confidence">Copilot Confidence Threshold</Label>
              <Input
                id="confidence"
                type="number"
                min={0}
                max={1}
                step={0.05}
                {...register("copilotConfidenceThreshold", { valueAsNumber: true })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Operational Defaults */}
      <Card>
        <CardHeader>
          <CardTitle>Operational Defaults</CardTitle>
          <CardDescription>Standard values for load scheduling and driver constraints.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="drumLimit">Drum Time Limit (min)</Label>
              <Input id="drumLimit" type="number" {...register("operationalDefaults.defaultDrumTimeLimitMin", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shortLoad">Short Load Threshold (yd³)</Label>
              <Input id="shortLoad" type="number" {...register("operationalDefaults.shortLoadThresholdYd", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="overtime">Overtime Start Hour</Label>
              <Input id="overtime" type="number" {...register("operationalDefaults.overtimeStartHour", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="satRate">Saturday Rate Multiplier</Label>
              <Input id="satRate" type="number" step={0.1} {...register("operationalDefaults.saturdayRateMultiplier", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pourWindow">Pour Window (min)</Label>
              <Input id="pourWindow" type="number" {...register("operationalDefaults.defaultPourWindowMin", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="minLoad">Min Load Size (yd³)</Label>
              <Input id="minLoad" type="number" {...register("operationalDefaults.minLoadSizeYd", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxLoads">Max Loads/Truck</Label>
              <Input id="maxLoads" type="number" {...register("operationalDefaults.maxLoadsPerTruck", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="washout">Washout Time (sec)</Label>
              <Input id="washout" type="number" {...register("operationalDefaults.washoutTimeSec", { valueAsNumber: true })} />
            </div>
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
