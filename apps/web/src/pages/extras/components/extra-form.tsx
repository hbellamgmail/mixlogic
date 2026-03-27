import type { ExtraConfigViewModel, ExtraCreateInput } from "@dcop/types";
import { useEffect } from "react";
import { emptyToNull } from "@/lib/form-utils";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SheetFooter } from "@/components/ui/sheet";

/* ------------------------------------------------------------------ */
/*  Options                                                            */
/* ------------------------------------------------------------------ */

const extraTypeOptions = [
  { value: "surcharge", label: "Surcharge" },
  { value: "fee", label: "Fee" },
  { value: "service", label: "Service" },
];

const calcMethodOptions = [
  { value: "flat", label: "Flat ($)" },
  { value: "per_yd", label: "Per Yard ($/yd)" },
  { value: "per_yd_under", label: "Per Yd Under Min ($/yd)" },
  { value: "per_minute", label: "Per Minute ($/min)" },
  { value: "per_mile", label: "Per Mile ($/mi)" },
  { value: "multiplier", label: "Multiplier (×)" },
  { value: "percentage", label: "Percentage (%)" },
];

const triggerOptions = [
  { value: "manual", label: "Manual" },
  { value: "auto_quantity", label: "Auto: Quantity" },
  { value: "auto_schedule", label: "Auto: Schedule" },
  { value: "auto_duration", label: "Auto: Duration" },
  { value: "auto_distance", label: "Auto: Distance" },
];

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const hourOptions = Array.from({ length: 24 }, (_, i) => {
  let label: string;
  if (i === 0) label = "12:00 AM";
  else if (i === 12) label = "12:00 PM";
  else if (i < 12) label = `${i}:00 AM`;
  else label = `${i - 12}:00 PM`;
  return { value: String(i), label };
});

/** Calc methods that use a threshold value */
const methodsWithThreshold = new Set(["per_yd_under", "per_minute", "per_mile"]);

function getThresholdLabel(method: string): string {
  if (method === "per_yd_under") return "Minimum Yards";
  if (method === "per_minute") return "Grace Minutes";
  if (method === "per_mile") return "Included Miles";
  return "Threshold";
}

function getThresholdHint(method: string): string {
  if (method === "per_yd_under") return "Orders below this quantity trigger the surcharge";
  if (method === "per_minute") return "Minutes of free time before charges begin";
  if (method === "per_mile") return "Miles included before per-mile surcharge applies";
  return "";
}

function getRateLabel(method: string): string {
  if (method === "percentage") return "Rate (%)";
  if (method === "multiplier") return "Multiplier";
  return "Rate ($)";
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

interface ExtraFormProps {
  extra?: ExtraConfigViewModel;
  onSubmit: (values: ExtraCreateInput) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

export function ExtraForm({ extra, onSubmit, onCancel, isSubmitting }: ExtraFormProps) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<ExtraCreateInput>({
    defaultValues: extra
      ? {
          code: extra.code,
          name: extra.name,
          externalId: extra.externalId ?? "",
          extraType: extra.extraType,
          status: extra.status,
          calcMethod: extra.calcMethod,
          calcRate: extra.calcRate,
          calcThreshold: extra.calcThreshold,
          trigger: extra.trigger,
          appliesOnDays: extra.appliesOnDays,
          appliesAfterHour: extra.appliesAfterHour,
          appliesBeforeHour: extra.appliesBeforeHour,
          waivable: extra.waivable,
          sortOrder: extra.sortOrder,
        }
      : {
          code: "",
          name: "",
          externalId: "",
          extraType: "surcharge",
          status: "active",
          calcMethod: "flat",
          calcRate: 0,
          calcThreshold: null,
          trigger: "manual",
          appliesOnDays: null,
          appliesAfterHour: null,
          appliesBeforeHour: null,
          waivable: true,
          sortOrder: 0,
        },
  });

  const watchedTrigger = useWatch({ control, name: "trigger" });
  const watchedCalcMethod = useWatch({ control, name: "calcMethod" });

  // Clear schedule fields when trigger changes away from auto_schedule
  useEffect(() => {
    if (watchedTrigger !== "auto_schedule") {
      setValue("appliesOnDays", null);
      setValue("appliesAfterHour", null);
      setValue("appliesBeforeHour", null);
    }
  }, [watchedTrigger, setValue]);

  function toggleDay(day: number) {
    const current = getValues("appliesOnDays") ?? [];
    const next = current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort();
    setValue("appliesOnDays", next.length > 0 ? next : null);
  }

  const currentDays = useWatch({ control, name: "appliesOnDays" }) ?? [];

  function handleFormSubmit(values: ExtraCreateInput) {
    onSubmit({
      ...values,
      externalId: emptyToNull(values.externalId) ?? undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit as any)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-4">
        {/* Identity */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identity</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="code">Code</Label>
              <Input id="code" placeholder="SL-FEE" {...register("code", { required: "Code is required" })} />
              {errors.code && <p className="text-xs text-destructive">{errors.code.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="externalId">External ID</Label>
              <Input id="externalId" placeholder="For external system reference" {...register("externalId")} />
              {errors.externalId && <p className="text-xs text-destructive">{errors.externalId.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" placeholder="Short Load Fee" {...register("name", { required: "Name is required" })} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>
        </div>

        {/* Type & Trigger */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Type & Trigger</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Extra Type</Label>
              <Controller
                control={control}
                name="extraType"
                rules={{ required: "Type is required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      {extraTypeOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label>Trigger</Label>
              <Controller
                control={control}
                name="trigger"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {triggerOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {/* Schedule fields — shown when trigger = auto_schedule */}
          {watchedTrigger === "auto_schedule" && (
            <div className="space-y-3 rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Days & hours when this extra auto-applies</p>
              <div className="flex flex-wrap gap-1">
                {dayLabels.map((label, idx) => (
                  <Button
                    key={idx}
                    type="button"
                    size="sm"
                    variant={currentDays.includes(idx) ? "default" : "outline"}
                    className="h-8 w-10 px-0 text-xs"
                    onClick={() => toggleDay(idx)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>After Hour</Label>
                  <Controller
                    control={control}
                    name="appliesAfterHour"
                    render={({ field }) => (
                      <Select
                        value={field.value != null ? String(field.value) : "__any__"}
                        onValueChange={(v) => field.onChange(v === "__any__" ? null : Number(v))}
                      >
                        <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__any__">Any</SelectItem>
                          {hourOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Before Hour</Label>
                  <Controller
                    control={control}
                    name="appliesBeforeHour"
                    render={({ field }) => (
                      <Select
                        value={field.value != null ? String(field.value) : "__any__"}
                        onValueChange={(v) => field.onChange(v === "__any__" ? null : Number(v))}
                      >
                        <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__any__">Any</SelectItem>
                          {hourOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Calculation */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Calculation</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Calc Method</Label>
              <Controller
                control={control}
                name="calcMethod"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {calcMethodOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="calcRate">{getRateLabel(watchedCalcMethod)}</Label>
              <Input
                id="calcRate"
                type="number"
                step="0.01"
                min="0"
                {...register("calcRate", { valueAsNumber: true, required: "Rate is required", min: { value: 0, message: "Must be 0 or greater" } })}
              />
              {errors.calcRate && <p className="text-xs text-destructive">{errors.calcRate.message}</p>}
            </div>
          </div>

          {methodsWithThreshold.has(watchedCalcMethod) && (
            <div className="space-y-2">
              <Label htmlFor="calcThreshold">{getThresholdLabel(watchedCalcMethod)}</Label>
              <Input
                id="calcThreshold"
                type="number"
                step="0.01"
                min="0"
                {...register("calcThreshold", { valueAsNumber: true })}
              />
              <p className="text-xs text-muted-foreground">{getThresholdHint(watchedCalcMethod)}</p>
            </div>
          )}
        </div>

        {/* Settings */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Settings</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="waivable"
                render={({ field }) => (
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                )}
              />
              <Label>Waivable</Label>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sortOrder">Sort Order</Label>
              <Input
                id="sortOrder"
                type="number"
                min="0"
                {...register("sortOrder", { valueAsNumber: true, min: { value: 0, message: "Must be 0 or greater" } })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </div>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : extra ? "Save Changes" : "Add Extra"}
        </Button>
      </SheetFooter>
    </form>
  );
}
