import type { FleetConfigViewModel, TruckCreateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";
import { emptyToNull, nanToNull } from "@/lib/form-utils";

const statusOptions = [
  { value: "at_plant", label: "At Plant" },
  { value: "loading", label: "Loading" },
  { value: "en_route", label: "En Route" },
  { value: "at_site", label: "At Site" },
  { value: "returning", label: "Returning" },
  { value: "idle", label: "Idle" },
  { value: "down", label: "Down" },
];

const truckTypeOptions = [
  { value: "rear_discharge", label: "Rear Discharge" },
  { value: "front_discharge", label: "Front Discharge" },
  { value: "volumetric", label: "Volumetric" },
  { value: "mini_batch", label: "Mini Batch" },
  { value: "pump", label: "Pump" },
  { value: "dump", label: "Dump" },
];

const transmissionOptions = [
  { value: "manual", label: "Manual" },
  { value: "automatic", label: "Automatic" },
  { value: "amt", label: "AMT" },
];

const fuelOptions = [
  { value: "diesel", label: "Diesel" },
  { value: "natural_gas", label: "Natural Gas" },
  { value: "electric", label: "Electric" },
  { value: "hybrid", label: "Hybrid" },
];

const assignmentOptions = [
  { value: "dedicated", label: "Dedicated" },
  { value: "float", label: "Float" },
  { value: "leased", label: "Leased" },
];

const ownershipOptions = [
  { value: "owned", label: "Owned" },
  { value: "leased", label: "Leased" },
  { value: "rented", label: "Rented" },
  { value: "owner_operator", label: "Owner Operator" },
];

function formatDateForInput(date: Date | null | undefined): string {
  if (!date) return "";
  return date.toISOString().split("T")[0];
}

/** Form values use strings for date inputs; converted back to Date before onSubmit. */
type TruckFormValues = Omit<
  TruckCreateInput,
  "registrationExpiry" | "dotInspectionExpiry" | "insuranceExpiry" | "lastPreventiveMaintenanceDate"
> & {
  driverId?: string | null;
  registrationExpiry?: string;
  dotInspectionExpiry?: string;
  insuranceExpiry?: string;
  lastPreventiveMaintenanceDate?: string;
};

function toDateOrUndefined(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

interface TruckFormProps {
  truck?: FleetConfigViewModel;
  plants: { id: string; name: string }[];
  drivers?: { id: string; name: string }[];
  onSubmit: (values: TruckCreateInput) => Promise<void> | void;
  onCancel: () => void;
}

export function TruckForm({ truck, plants, drivers = [], onSubmit, onCancel }: TruckFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<TruckFormValues>({
    defaultValues: {
      truckNumber: truck?.truckNumber ?? "",
      name: truck?.name ?? "",
      externalId: truck?.externalId ?? "",
      status: truck?.status ?? "idle",
      truckType: truck?.truckType ?? "rear_discharge",
      drumCapacityYd: truck?.drumCapacityYd ?? 10,
      chassisMake: truck?.chassisMake ?? "",
      chassisModel: truck?.chassisModel ?? "",
      chassisYear: truck?.chassisYear ?? undefined,
      axleCount: truck?.axleCount ?? undefined,
      gvwrLbs: truck?.gvwrLbs ?? undefined,
      tareLbs: truck?.tareLbs ?? undefined,
      transmissionType: truck?.transmissionType ?? undefined,
      fuelType: truck?.fuelType ?? undefined,
      homePlantId: truck?.homePlantId ?? plants[0]?.id ?? "",
      driverId: truck?.driverId ?? null,
      assignmentType: truck?.assignmentType ?? "dedicated",
      currentPlantId: truck?.currentPlantId ?? undefined,
      ownershipType: truck?.ownershipType ?? "owned",
      vin: truck?.vin ?? "",
      licensePlate: truck?.licensePlate ?? "",
      licensePlateState: truck?.licensePlateState ?? "",
      registrationExpiry: formatDateForInput(truck?.registrationExpiry),
      gpsDeviceId: truck?.gpsDeviceId ?? "",
      gpsProvider: truck?.gpsProvider ?? "",
      eldDeviceId: truck?.eldDeviceId ?? "",
      dotInspectionExpiry: formatDateForInput(truck?.dotInspectionExpiry),
      insuranceExpiry: formatDateForInput(truck?.insuranceExpiry),
      insuranceCarrier: truck?.insuranceCarrier ?? "",
      odometer: truck?.odometer ?? undefined,
      engineHours: truck?.engineHours ?? undefined,
      lastPreventiveMaintenanceDate: formatDateForInput(truck?.lastPreventiveMaintenanceDate),
      nextPreventiveMaintenanceMiles: truck?.nextPreventiveMaintenanceMiles ?? undefined,
      hourlyOperatingCost: truck?.hourlyOperatingCost ?? undefined,
    },
  });

  async function handleFormSubmit(values: TruckFormValues) {
    const { registrationExpiry, dotInspectionExpiry, insuranceExpiry, lastPreventiveMaintenanceDate, ...rest } = values;
    await onSubmit({
      ...rest,
      externalId: emptyToNull(rest.externalId) ?? undefined,
      vin: emptyToNull(rest.vin),
      licensePlate: emptyToNull(rest.licensePlate),
      licensePlateState: emptyToNull(rest.licensePlateState),
      chassisMake: emptyToNull(rest.chassisMake),
      chassisModel: emptyToNull(rest.chassisModel),
      gpsDeviceId: emptyToNull(rest.gpsDeviceId),
      gpsProvider: emptyToNull(rest.gpsProvider),
      eldDeviceId: emptyToNull(rest.eldDeviceId),
      insuranceCarrier: emptyToNull(rest.insuranceCarrier),
      chassisYear: nanToNull(rest.chassisYear),
      axleCount: nanToNull(rest.axleCount),
      gvwrLbs: nanToNull(rest.gvwrLbs),
      tareLbs: nanToNull(rest.tareLbs),
      odometer: nanToNull(rest.odometer),
      engineHours: nanToNull(rest.engineHours),
      nextPreventiveMaintenanceMiles: nanToNull(rest.nextPreventiveMaintenanceMiles),
      hourlyOperatingCost: nanToNull(rest.hourlyOperatingCost),
      registrationExpiry: toDateOrUndefined(registrationExpiry),
      dotInspectionExpiry: toDateOrUndefined(dotInspectionExpiry),
      insuranceExpiry: toDateOrUndefined(insuranceExpiry),
      lastPreventiveMaintenanceDate: toDateOrUndefined(lastPreventiveMaintenanceDate),
    } as TruckCreateInput);
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
      {/* Identity */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identity</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="truck-number">Truck Number *</Label>
            <Input id="truck-number" placeholder="e.g. T-214" {...register("truckNumber", { required: "Required" })} />
            {errors.truckNumber && <p className="text-sm text-destructive">{errors.truckNumber.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-name">Name *</Label>
            <Input id="truck-name" placeholder="e.g. Truck 214" {...register("name", { required: "Required" })} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="truck-externalId">External ID</Label>
            <Input id="truck-externalId" placeholder="e.g. T-214" {...register("externalId")} />
            {errors.externalId && <p className="text-sm text-destructive">{errors.externalId.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-status">Status *</Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="truck-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </div>

      {/* Vehicle Specs */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Vehicle Specs</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="truck-type">Type *</Label>
            <Controller
              name="truckType"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="truck-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {truckTypeOptions.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-drum">Drum Capacity (yd) *</Label>
            <Input id="truck-drum" type="number" min={0} max={20} step="any" {...register("drumCapacityYd", { required: "Required", valueAsNumber: true })} />
            {errors.drumCapacityYd && <p className="text-sm text-destructive">{errors.drumCapacityYd.message}</p>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="truck-make">Chassis Make</Label>
            <Input id="truck-make" placeholder="e.g. Mack" {...register("chassisMake")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-model">Model</Label>
            <Input id="truck-model" placeholder="e.g. Granite" {...register("chassisModel")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-year">Year</Label>
            <Input id="truck-year" type="number" min={1980} max={2040} {...register("chassisYear", { valueAsNumber: true })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="truck-axles">Axle Count</Label>
            <Input id="truck-axles" type="number" min={2} max={10} {...register("axleCount", { valueAsNumber: true })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-gvwr">GVWR (lbs)</Label>
            <Input id="truck-gvwr" type="number" min={10000} max={100000} {...register("gvwrLbs", { valueAsNumber: true })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-tare">Tare (lbs)</Label>
            <Input id="truck-tare" type="number" min={5000} max={60000} {...register("tareLbs", { valueAsNumber: true })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="truck-trans">Transmission</Label>
            <Controller
              name="transmissionType"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || undefined)}>
                  <SelectTrigger id="truck-trans">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    {transmissionOptions.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-fuel">Fuel Type</Label>
            <Controller
              name="fuelType"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || undefined)}>
                  <SelectTrigger id="truck-fuel">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    {fuelOptions.map((f) => (
                      <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </div>

      {/* Assignment */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assignment</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="truck-home-plant">Home Plant *</Label>
            <Controller
              name="homePlantId"
              control={control}
              rules={{ required: "Required" }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="truck-home-plant">
                    <SelectValue />
                  </SelectTrigger>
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
            <Label htmlFor="truck-driver">Driver</Label>
            <Controller
              name="driverId"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? "__none"} onValueChange={(v) => field.onChange(v === "__none" ? null : v)}>
                  <SelectTrigger id="truck-driver">
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Unassigned</SelectItem>
                    {drivers.map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="truck-assignment">Assignment</Label>
            <Controller
              name="assignmentType"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? "dedicated"} onValueChange={field.onChange}>
                  <SelectTrigger id="truck-assignment">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {assignmentOptions.map((a) => (
                      <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-ownership">Ownership</Label>
            <Controller
              name="ownershipType"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? "owned"} onValueChange={field.onChange}>
                  <SelectTrigger id="truck-ownership">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ownershipOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </div>

      {/* Registration */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Registration</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="truck-vin">VIN</Label>
            <Input id="truck-vin" placeholder="17-character VIN" {...register("vin")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-plate">License Plate</Label>
            <Input id="truck-plate" placeholder="e.g. RM-2140" {...register("licensePlate")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-plate-state">State</Label>
            <Input id="truck-plate-state" placeholder="e.g. IL" maxLength={2} {...register("licensePlateState")} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="truck-reg-expiry">Registration Expiry</Label>
          <Input id="truck-reg-expiry" type="date" {...register("registrationExpiry")} />
        </div>
      </div>

      {/* Telematics */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Telematics</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="truck-gps">GPS Device ID</Label>
            <Input id="truck-gps" {...register("gpsDeviceId")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-gps-provider">GPS Provider</Label>
            <Input id="truck-gps-provider" placeholder="e.g. Samsara" {...register("gpsProvider")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-eld">ELD Device ID</Label>
            <Input id="truck-eld" {...register("eldDeviceId")} />
          </div>
        </div>
      </div>

      {/* Compliance */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Compliance</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="truck-dot">DOT Inspection Expiry</Label>
            <Input id="truck-dot" type="date" {...register("dotInspectionExpiry")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-ins-expiry">Insurance Expiry</Label>
            <Input id="truck-ins-expiry" type="date" {...register("insuranceExpiry")} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="truck-ins-carrier">Insurance Carrier</Label>
          <Input id="truck-ins-carrier" placeholder="e.g. Great Lakes Mutual" {...register("insuranceCarrier")} />
        </div>
      </div>

      {/* Maintenance & Cost */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Maintenance & Cost</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="truck-odometer">Odometer</Label>
            <Input id="truck-odometer" type="number" min={0} {...register("odometer", { valueAsNumber: true })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-engine-hrs">Engine Hours</Label>
            <Input id="truck-engine-hrs" type="number" min={0} {...register("engineHours", { valueAsNumber: true })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="truck-last-pm">Last PM Date</Label>
            <Input id="truck-last-pm" type="date" {...register("lastPreventiveMaintenanceDate")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="truck-next-pm">Next PM (miles)</Label>
            <Input id="truck-next-pm" type="number" min={0} {...register("nextPreventiveMaintenanceMiles", { valueAsNumber: true })} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="truck-hourly-cost">Hourly Operating Cost ($)</Label>
          <Input id="truck-hourly-cost" type="number" min={0} step="any" {...register("hourlyOperatingCost", { valueAsNumber: true })} />
        </div>
      </div>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? (truck ? "Saving..." : "Adding...")
            : (truck ? "Save Changes" : "Add Truck")}
        </Button>
      </SheetFooter>
    </form>
  );
}
