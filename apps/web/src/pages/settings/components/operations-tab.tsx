import type { TenantOperationsInput, TenantSettingsViewModel } from "@dcop/types";
import { tenantOperationsSchema } from "@dcop/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { applyValidationIssues, nanToNull } from "@/lib/form-utils";

interface OperationsTabProps {
  data: TenantSettingsViewModel;
  onSave: (values: TenantOperationsInput) => Promise<void>;
  isSaving: boolean;
}

interface OperationsFormValues {
  timezone: string;
  unitSystem: string;
  locale: string;
  currency: string;
  fiscalYearStartMonth: number;
  dispatchMode: TenantOperationsInput["dispatchMode"];
  copilotConfidenceThreshold: number;
  serviceRadiusMiles: number | null;
  operatesOwnFleet: boolean;
  hasCentralDispatch: boolean;
  operationalDefaults: TenantOperationsInput["operationalDefaults"];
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
  const { register, handleSubmit, control, setError, formState: { errors } } = useForm<OperationsFormValues>({
    resolver: zodResolver(tenantOperationsSchema) as never,
    defaultValues: {
      timezone: data.timezone,
      unitSystem: data.unitSystem,
      locale: data.locale,
      currency: data.currency,
      fiscalYearStartMonth: data.fiscalYearStartMonth,
      dispatchMode: data.dispatchMode as TenantOperationsInput["dispatchMode"],
      copilotConfidenceThreshold: data.copilotConfidenceThreshold,
      serviceRadiusMiles: data.serviceRadiusMiles,
      operatesOwnFleet: data.operatesOwnFleet,
      hasCentralDispatch: data.hasCentralDispatch,
      operationalDefaults: data.operationalDefaults,
    },
  });

  async function onSubmit(values: OperationsFormValues) {
    const payload: TenantOperationsInput = {
      timezone: values.timezone,
      unitSystem: values.unitSystem as TenantOperationsInput["unitSystem"],
      locale: values.locale.trim(),
      currency: values.currency.trim().toUpperCase(),
      fiscalYearStartMonth: values.fiscalYearStartMonth,
      dispatchMode: values.dispatchMode,
      copilotConfidenceThreshold: values.copilotConfidenceThreshold,
      serviceRadiusMiles: nanToNull(values.serviceRadiusMiles),
      operatesOwnFleet: values.operatesOwnFleet,
      hasCentralDispatch: values.hasCentralDispatch,
      operationalDefaults: values.operationalDefaults,
    };

    try {
      await onSave(payload);
    } catch (err) {
      applyValidationIssues(err, setError);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit as never)} className="space-y-6">
      {/* Regional */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Regional Settings
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Timezone, units, locale, and fiscal year.</p>
        </div>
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
            {errors.timezone && <p className="text-xs text-destructive">{errors.timezone.message}</p>}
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
            {errors.unitSystem && <p className="text-xs text-destructive">{errors.unitSystem.message}</p>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="locale">Locale</Label>
            <Input id="locale" {...register("locale")} />
            {errors.locale && <p className="text-xs text-destructive">{errors.locale.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="currency">Currency</Label>
            <Input id="currency" {...register("currency")} />
            {errors.currency && <p className="text-xs text-destructive">{errors.currency.message}</p>}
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
            {errors.fiscalYearStartMonth && <p className="text-xs text-destructive">{errors.fiscalYearStartMonth.message}</p>}
          </div>
        </div>
      </div>

      {/* Dispatch */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Dispatch Configuration
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">AI copilot mode and confidence settings.</p>
        </div>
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
            {errors.dispatchMode && <p className="text-xs text-destructive">{errors.dispatchMode.message}</p>}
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
            {errors.copilotConfidenceThreshold && <p className="text-xs text-destructive">{errors.copilotConfidenceThreshold.message}</p>}
          </div>
        </div>
      </div>

      {/* Operational Scale */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Operational Scale
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Fleet ownership and service coverage.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="serviceRadius">Service Radius (miles)</Label>
          <Input
            id="serviceRadius"
            type="number"
            min={1}
            max={200}
            {...register("serviceRadiusMiles", { valueAsNumber: true })}
          />
          {errors.serviceRadiusMiles ? (
            <p className="text-xs text-destructive">{errors.serviceRadiusMiles.message}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Leave blank if you do not enforce a default delivery limit.</p>
          )}
        </div>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="operatesOwnFleet">Operates Own Fleet</Label>
            <p className="text-sm text-muted-foreground">Company owns and operates its delivery trucks.</p>
          </div>
          <Controller
            name="operatesOwnFleet"
            control={control}
            render={({ field }) => (
              <Switch id="operatesOwnFleet" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="hasCentralDispatch">Central Dispatch</Label>
            <p className="text-sm text-muted-foreground">Dispatching is managed from a central office.</p>
          </div>
          <Controller
            name="hasCentralDispatch"
            control={control}
            render={({ field }) => (
              <Switch id="hasCentralDispatch" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
        </div>
      </div>

      {/* Operational Defaults */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Operational Defaults
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Standard values for load scheduling and driver constraints.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <Label htmlFor="drumLimit">Drum Time Limit (min)</Label>
            <Input id="drumLimit" type="number" {...register("operationalDefaults.defaultDrumTimeLimitMin", { valueAsNumber: true })} />
            {errors.operationalDefaults?.defaultDrumTimeLimitMin && <p className="text-xs text-destructive">{errors.operationalDefaults.defaultDrumTimeLimitMin.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="shortLoad">Short Load Threshold (yd³)</Label>
            <Input id="shortLoad" type="number" {...register("operationalDefaults.shortLoadThresholdYd", { valueAsNumber: true })} />
            {errors.operationalDefaults?.shortLoadThresholdYd && <p className="text-xs text-destructive">{errors.operationalDefaults.shortLoadThresholdYd.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="overtime">Overtime Start Hour</Label>
            <Input id="overtime" type="number" {...register("operationalDefaults.overtimeStartHour", { valueAsNumber: true })} />
            {errors.operationalDefaults?.overtimeStartHour && <p className="text-xs text-destructive">{errors.operationalDefaults.overtimeStartHour.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="satRate">Saturday Rate Multiplier</Label>
            <Input id="satRate" type="number" step={0.1} {...register("operationalDefaults.saturdayRateMultiplier", { valueAsNumber: true })} />
            {errors.operationalDefaults?.saturdayRateMultiplier && <p className="text-xs text-destructive">{errors.operationalDefaults.saturdayRateMultiplier.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="pourWindow">Pour Window (min)</Label>
            <Input id="pourWindow" type="number" {...register("operationalDefaults.defaultPourWindowMin", { valueAsNumber: true })} />
            {errors.operationalDefaults?.defaultPourWindowMin && <p className="text-xs text-destructive">{errors.operationalDefaults.defaultPourWindowMin.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="minLoad">Min Load Size (yd³)</Label>
            <Input id="minLoad" type="number" {...register("operationalDefaults.minLoadSizeYd", { valueAsNumber: true })} />
            {errors.operationalDefaults?.minLoadSizeYd && <p className="text-xs text-destructive">{errors.operationalDefaults.minLoadSizeYd.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="maxLoads">Max Loads/Truck</Label>
            <Input id="maxLoads" type="number" {...register("operationalDefaults.maxLoadsPerTruck", { valueAsNumber: true })} />
            {errors.operationalDefaults?.maxLoadsPerTruck && <p className="text-xs text-destructive">{errors.operationalDefaults.maxLoadsPerTruck.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="washout">Washout Time (sec)</Label>
            <Input id="washout" type="number" {...register("operationalDefaults.washoutTimeSec", { valueAsNumber: true })} />
            {errors.operationalDefaults?.washoutTimeSec && <p className="text-xs text-destructive">{errors.operationalDefaults.washoutTimeSec.message}</p>}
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
