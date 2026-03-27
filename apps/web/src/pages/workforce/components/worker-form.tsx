import type { Plant, WorkerConfigViewModel, WorkerCreateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { emptyToNull } from "@/lib/form-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";

const workerTypeOptions = [
  { value: "driver", label: "Driver" },
  { value: "maintenance", label: "Maintenance" },
  { value: "support", label: "Support" },
  { value: "yard", label: "Yard" },
];

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "on_leave", label: "On Leave" },
];

const payRateTypeOptions = [
  { value: "hourly", label: "Hourly" },
  { value: "per_load", label: "Per Load" },
  { value: "salary", label: "Salary" },
];

function formatDateForInput(date: Date | null | undefined): string {
  if (!date) return "";
  return new Date(date).toISOString().split("T")[0];
}

function toDateOrUndefined(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

type WorkerFormValues = Omit<
  WorkerCreateInput,
  "cdlExpiry" | "medicalCertExpiry" | "hireDate"
> & {
  cdlExpiry?: string;
  medicalCertExpiry?: string;
  hireDate?: string;
  certificationsText?: string;
};

interface WorkerFormProps {
  worker?: WorkerConfigViewModel;
  plants: Plant[];
  onSubmit: (values: WorkerCreateInput) => Promise<void> | void;
  onCancel: () => void;
}

export function WorkerForm({ worker, plants, onSubmit, onCancel }: WorkerFormProps) {
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<WorkerFormValues>({
    defaultValues: {
      firstName: worker?.firstName ?? "",
      lastName: worker?.lastName ?? "",
      externalId: worker?.externalId ?? "",
      workerType: worker?.workerType ?? "driver",
      status: worker?.status ?? "active",
      phone: worker?.phone ?? "",
      email: worker?.email ?? "",
      emergencyContactName: worker?.emergencyContactName ?? "",
      emergencyContactPhone: worker?.emergencyContactPhone ?? "",
      cdlNumber: worker?.cdlNumber ?? "",
      cdlExpiry: formatDateForInput(worker?.cdlExpiry),
      medicalCertExpiry: formatDateForInput(worker?.medicalCertExpiry),
      homePlantId: worker?.homePlantId ?? plants[0]?.id ?? "",
      defaultStartTime: worker?.defaultStartTime ?? "05:00",
      hoursDailyLimit: worker?.hoursDailyLimit ?? 14,
      hoursWeeklyLimit: worker?.hoursWeeklyLimit ?? 70,
      payRateType: worker?.payRateType as WorkerFormValues["payRateType"] ?? "hourly",
      payRate: worker?.payRate ?? 0,
      payrollId: worker?.payrollId ?? "",
      payrollSystem: worker?.payrollSystem ?? "",
      hireDate: formatDateForInput(worker?.hireDate),
      certificationsText: worker?.certifications?.join(", ") ?? "",
    },
  });

  const workerType = watch("workerType");
  const isDriver = workerType === "driver";

  async function handleFormSubmit(values: WorkerFormValues) {
    const { cdlExpiry, medicalCertExpiry, hireDate, certificationsText, ...rest } = values;
    const certs = (certificationsText ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    // Convert empty strings to null for nullable fields
    const nullableStringFields = [
      "phone", "email", "emergencyContactName", "emergencyContactPhone",
      "cdlNumber", "payrollId", "payrollSystem",
    ] as const;
    const cleaned = { ...rest } as Record<string, unknown>;
    for (const key of nullableStringFields) {
      if (cleaned[key] === "") cleaned[key] = null;
    }

    await onSubmit({
      ...cleaned,
      externalId: emptyToNull(values.externalId) ?? undefined,
      cdlExpiry: toDateOrUndefined(cdlExpiry),
      medicalCertExpiry: toDateOrUndefined(medicalCertExpiry),
      hireDate: toDateOrUndefined(hireDate),
      certifications: certs,
    } as WorkerCreateInput);
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
      {/* Identity */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Identity</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="worker-first-name">First Name *</Label>
            <Input id="worker-first-name" placeholder="e.g. Maria" {...register("firstName", { required: "Required" })} />
            {errors.firstName && <p className="text-sm text-destructive">{errors.firstName.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="worker-last-name">Last Name *</Label>
            <Input id="worker-last-name" placeholder="e.g. Ortega" {...register("lastName", { required: "Required" })} />
            {errors.lastName && <p className="text-sm text-destructive">{errors.lastName.message}</p>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="worker-external-id">External ID</Label>
            <Input id="worker-external-id" placeholder="For external system reference" {...register("externalId")} />
            {errors.externalId && <p className="text-sm text-destructive">{errors.externalId.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="worker-type">Type *</Label>
            <Controller
              name="workerType"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="worker-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {workerTypeOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="worker-status">Status *</Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="worker-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </div>

      {/* Contact */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Contact</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="worker-phone">Phone</Label>
            <Input id="worker-phone" placeholder="e.g. (312) 555-1234" {...register("phone")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="worker-email">Email</Label>
            <Input id="worker-email" type="email" placeholder="e.g. maria@company.com" {...register("email")} />
          </div>
        </div>
      </div>

      {/* Emergency Contact */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Emergency Contact</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="worker-emerg-name">Name</Label>
            <Input id="worker-emerg-name" placeholder="e.g. Carlos Ortega" {...register("emergencyContactName")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="worker-emerg-phone">Phone</Label>
            <Input id="worker-emerg-phone" placeholder="e.g. (312) 555-5678" {...register("emergencyContactPhone")} />
          </div>
        </div>
      </div>

      {/* License & Compliance (drivers only) */}
      {isDriver && (
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">License & Compliance</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="worker-cdl">CDL Number</Label>
              <Input id="worker-cdl" placeholder="e.g. IL-123456" {...register("cdlNumber")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="worker-cdl-expiry">CDL Expiry</Label>
              <Input id="worker-cdl-expiry" type="date" {...register("cdlExpiry")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="worker-med-cert">Medical Cert Expiry</Label>
              <Input id="worker-med-cert" type="date" {...register("medicalCertExpiry")} />
            </div>
          </div>
        </div>
      )}

      {/* Assignment */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Assignment</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="worker-home-plant">Home Plant *</Label>
            <Controller
              name="homePlantId"
              control={control}
              rules={{ required: "Required" }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="worker-home-plant"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {plants.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.homePlantId && <p className="text-sm text-destructive">{errors.homePlantId.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="worker-start-time">Default Start Time *</Label>
            <Input id="worker-start-time" placeholder="e.g. 05:00" {...register("defaultStartTime", { required: "Required" })} />
            {errors.defaultStartTime && <p className="text-sm text-destructive">{errors.defaultStartTime.message}</p>}
          </div>
        </div>
      </div>

      {/* HOS Limits (drivers only) */}
      {isDriver && (
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">HOS Limits</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="worker-daily-limit">Daily Limit (hrs)</Label>
              <Input id="worker-daily-limit" type="number" min={0} max={24} step="any" {...register("hoursDailyLimit", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="worker-weekly-limit">Weekly Limit (hrs)</Label>
              <Input id="worker-weekly-limit" type="number" min={0} max={168} step="any" {...register("hoursWeeklyLimit", { valueAsNumber: true })} />
            </div>
          </div>
        </div>
      )}

      {/* Pay & Payroll */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Pay & Payroll</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="worker-pay-type">Pay Rate Type</Label>
            <Controller
              name="payRateType"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? "hourly"} onValueChange={field.onChange}>
                  <SelectTrigger id="worker-pay-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {payRateTypeOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="worker-pay-rate">Pay Rate ($)</Label>
            <Input id="worker-pay-rate" type="number" min={0} step="any" {...register("payRate", { valueAsNumber: true })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="worker-payroll-id">Payroll ID</Label>
            <Input id="worker-payroll-id" placeholder="e.g. PAY-001" {...register("payrollId")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="worker-payroll-system">Payroll System</Label>
            <Input id="worker-payroll-system" placeholder="e.g. ADP, Paychex" {...register("payrollSystem")} />
          </div>
        </div>
      </div>

      {/* Employment */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Employment</h3>
        <div className="space-y-2">
          <Label htmlFor="worker-hire-date">Hire Date</Label>
          <Input id="worker-hire-date" type="date" {...register("hireDate")} />
        </div>
      </div>

      {/* Certifications */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Certifications</h3>
        <div className="space-y-2">
          <Label htmlFor="worker-certs">Certifications (comma-separated)</Label>
          <Input id="worker-certs" placeholder="e.g. CDL-A, hazmat, ACI, welding" {...register("certificationsText")} />
        </div>
      </div>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? (worker ? "Saving..." : "Adding...")
            : (worker ? "Save Changes" : "Add Worker")}
        </Button>
      </SheetFooter>
    </form>
  );
}
