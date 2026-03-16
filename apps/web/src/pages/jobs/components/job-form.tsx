import type { JobConfigViewModel, JobCreateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DialogFooter } from "@/components/ui/dialog";
import { emptyToNull, nanToNull } from "@/lib/form-utils";

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
  { value: "cancelled", label: "Cancelled" },
];

const pourTypeOptions = [
  { value: "flatwork", label: "Flatwork" },
  { value: "structural", label: "Structural" },
  { value: "foundation", label: "Foundation" },
  { value: "walls", label: "Walls" },
  { value: "paving", label: "Paving" },
  { value: "grout", label: "Grout" },
  { value: "other", label: "Other" },
];

const placementMethodOptions = [
  { value: "direct", label: "Direct" },
  { value: "boom_pump", label: "Boom Pump" },
  { value: "line_pump", label: "Line Pump" },
  { value: "conveyor", label: "Conveyor" },
  { value: "bucket", label: "Bucket" },
  { value: "other", label: "Other" },
];

const segmentOptions = [
  { value: "residential", label: "Residential" },
  { value: "commercial", label: "Commercial" },
  { value: "infrastructure", label: "Infrastructure" },
  { value: "industrial", label: "Industrial" },
  { value: "institutional", label: "Institutional" },
];

const maxTruckSizeOptions = [
  { value: "standard", label: "Standard" },
  { value: "short", label: "Short" },
  { value: "mini", label: "Mini" },
];

interface JobFormValues {
  name: string;
  code: string;
  externalId: string;
  customerId: string;
  status: string;
  // Site address
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  // Location
  county: string;
  accessNotes: string;
  maxTruckSize: string;
  // Pour info
  pourType: string;
  placementMethod: string;
  segment: string;
  defaultMixId: string;
  estimatedVolumeYd: number | undefined;
  // Scheduling
  startDate: string;
  estimatedEndDate: string;
  preferredDeliveryWindow: string;
  loadSpacingMin: number | undefined;
  // Commercial
  poNumber: string;
  isDotJob: boolean;
  isPrevailingWage: boolean;
  // Operations
  defaultPlantId: string;
  travelTimeMin: number | undefined;
  siteContactName: string;
  siteContactPhone: string;
  // Notes
  notes: string;
}

interface JobFormProps {
  job?: JobConfigViewModel;
  customers: { id: string; name: string }[];
  plants: { id: string; name: string }[];
  mixes: { id: string; name: string }[];
  onSubmit: (values: JobCreateInput) => Promise<void> | void;
  onCancel: () => void;
}

export function JobForm({ job, customers, plants, mixes, onSubmit, onCancel }: JobFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<JobFormValues>({
    defaultValues: {
      name: job?.name ?? "",
      code: job?.code ?? "",
      externalId: job?.externalId ?? "",
      customerId: job?.customerId ?? customers[0]?.id ?? "",
      status: job?.status ?? "active",
      street: job?.siteAddress?.street ?? "",
      city: job?.siteAddress?.city ?? "",
      state: job?.siteAddress?.state ?? "",
      zip: job?.siteAddress?.zip ?? "",
      country: job?.siteAddress?.country ?? "US",
      county: job?.county ?? "",
      accessNotes: job?.accessNotes ?? "",
      maxTruckSize: job?.maxTruckSize ?? "",
      pourType: job?.pourType ?? "",
      placementMethod: job?.placementMethod ?? "",
      segment: job?.segment ?? "",
      defaultMixId: job?.defaultMixId ?? "",
      estimatedVolumeYd: job?.estimatedVolumeYd ?? undefined,
      startDate: job?.startDate ?? "",
      estimatedEndDate: job?.estimatedEndDate ?? "",
      preferredDeliveryWindow: job?.preferredDeliveryWindow ?? "",
      loadSpacingMin: job?.loadSpacingMin ?? undefined,
      poNumber: job?.poNumber ?? "",
      isDotJob: job?.isDotJob ?? false,
      isPrevailingWage: job?.isPrevailingWage ?? false,
      defaultPlantId: job?.defaultPlantId ?? "",
      travelTimeMin: job?.travelTimeMin ?? undefined,
      siteContactName: job?.siteContactName ?? "",
      siteContactPhone: job?.siteContactPhone ?? "",
      notes: job?.notes ?? "",
    },
  });

  async function handleFormSubmit(values: JobFormValues) {
    await onSubmit({
      name: values.name,
      code: values.code,
      externalId: values.externalId,
      customerId: values.customerId,
      status: values.status as JobCreateInput["status"],
      siteAddress: {
        street: values.street.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        zip: values.zip.trim(),
        country: values.country.trim() || "US",
      },
      county: emptyToNull(values.county),
      accessNotes: emptyToNull(values.accessNotes),
      maxTruckSize: (emptyToNull(values.maxTruckSize) as JobCreateInput["maxTruckSize"]) ?? undefined,
      pourType: (emptyToNull(values.pourType) as JobCreateInput["pourType"]) ?? undefined,
      placementMethod: (emptyToNull(values.placementMethod) as JobCreateInput["placementMethod"]) ?? undefined,
      segment: (emptyToNull(values.segment) as JobCreateInput["segment"]) ?? undefined,
      defaultMixId: emptyToNull(values.defaultMixId),
      estimatedVolumeYd: nanToNull(values.estimatedVolumeYd),
      startDate: emptyToNull(values.startDate),
      estimatedEndDate: emptyToNull(values.estimatedEndDate),
      preferredDeliveryWindow: emptyToNull(values.preferredDeliveryWindow),
      loadSpacingMin: nanToNull(values.loadSpacingMin),
      poNumber: emptyToNull(values.poNumber),
      isDotJob: values.isDotJob,
      isPrevailingWage: values.isPrevailingWage,
      defaultPlantId: emptyToNull(values.defaultPlantId),
      travelTimeMin: nanToNull(values.travelTimeMin),
      siteContactName: emptyToNull(values.siteContactName),
      siteContactPhone: emptyToNull(values.siteContactPhone),
      notes: emptyToNull(values.notes),
    } as JobCreateInput);
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
      <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
        {/* Identity */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Identity</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-name">Name *</Label>
              <Input id="job-name" placeholder="e.g. Riverfront Phase 2" {...register("name", { required: "Required" })} />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-code">Code *</Label>
              <Input id="job-code" placeholder="e.g. RIV-P2" {...register("code", { required: "Required" })} />
              {errors.code && <p className="text-sm text-destructive">{errors.code.message}</p>}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-ext">External ID *</Label>
              <Input id="job-ext" {...register("externalId", { required: "Required" })} />
              {errors.externalId && <p className="text-sm text-destructive">{errors.externalId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-customer">Customer *</Label>
              <Controller
                name="customerId"
                control={control}
                rules={{ required: "Required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="job-customer"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {customers.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.customerId && <p className="text-sm text-destructive">{errors.customerId.message}</p>}
            </div>
          </div>
          <div className="space-y-2 sm:w-1/2">
            <Label htmlFor="job-status">Status</Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="job-status"><SelectValue /></SelectTrigger>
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

        {/* Site Address */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Site Address</h3>
          <div className="space-y-2">
            <Label htmlFor="job-street">Street *</Label>
            <Input id="job-street" placeholder="123 Construction Ave" {...register("street", { required: "Required" })} />
            {errors.street && <p className="text-sm text-destructive">{errors.street.message}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="job-city">City *</Label>
              <Input id="job-city" {...register("city", { required: "Required" })} />
              {errors.city && <p className="text-sm text-destructive">{errors.city.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-state">State *</Label>
              <Input id="job-state" maxLength={2} placeholder="IL" {...register("state", { required: "Required" })} />
              {errors.state && <p className="text-sm text-destructive">{errors.state.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-zip">Zip *</Label>
              <Input id="job-zip" placeholder="60601" {...register("zip", { required: "Required" })} />
              {errors.zip && <p className="text-sm text-destructive">{errors.zip.message}</p>}
            </div>
          </div>
        </div>

        {/* Location Details */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Location</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-county">County</Label>
              <Input id="job-county" {...register("county")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-truck-size">Max Truck Size</Label>
              <Controller
                name="maxTruckSize"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <SelectTrigger id="job-truck-size"><SelectValue placeholder="Standard" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">No restriction</SelectItem>
                      {maxTruckSizeOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="job-access">Access Notes</Label>
            <Textarea id="job-access" placeholder="e.g. Gate code 1234, enter from south side..." rows={2} {...register("accessNotes")} />
          </div>
        </div>

        {/* Pour Info */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Pour Info</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="job-pour">Pour Type</Label>
              <Controller
                name="pourType"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <SelectTrigger id="job-pour"><SelectValue placeholder="Select..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">None</SelectItem>
                      {pourTypeOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-placement">Placement Method</Label>
              <Controller
                name="placementMethod"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <SelectTrigger id="job-placement"><SelectValue placeholder="Select..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">None</SelectItem>
                      {placementMethodOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-segment">Segment</Label>
              <Controller
                name="segment"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <SelectTrigger id="job-segment"><SelectValue placeholder="Select..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">None</SelectItem>
                      {segmentOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-mix">Default Mix</Label>
              <Controller
                name="defaultMixId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <SelectTrigger id="job-mix"><SelectValue placeholder="None" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">None</SelectItem>
                      {mixes.map((m) => (
                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-est-vol">Estimated Volume (yd)</Label>
              <Input id="job-est-vol" type="number" min={0} step="any" {...register("estimatedVolumeYd", { valueAsNumber: true })} />
            </div>
          </div>
        </div>

        {/* Scheduling */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Scheduling</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-start">Start Date</Label>
              <Input id="job-start" type="date" {...register("startDate")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-end">Estimated End Date</Label>
              <Input id="job-end" type="date" {...register("estimatedEndDate")} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-window">Preferred Delivery Window</Label>
              <Input id="job-window" placeholder="e.g. 6:00 AM - 2:00 PM" {...register("preferredDeliveryWindow")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-spacing">Load Spacing (min)</Label>
              <Input id="job-spacing" type="number" min={1} max={120} {...register("loadSpacingMin", { valueAsNumber: true })} />
            </div>
          </div>
        </div>

        {/* Commercial */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Commercial & Compliance</h3>
          <div className="space-y-2 sm:w-1/2">
            <Label htmlFor="job-po">PO Number</Label>
            <Input id="job-po" {...register("poNumber")} />
          </div>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register("isDotJob")} />
              DOT Job
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register("isPrevailingWage")} />
              Prevailing Wage
            </label>
          </div>
        </div>

        {/* Operations */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Operations</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-plant">Default Plant</Label>
              <Controller
                name="defaultPlantId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <SelectTrigger id="job-plant"><SelectValue placeholder="None" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">None</SelectItem>
                      {plants.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-travel">Travel Time (min)</Label>
              <Input id="job-travel" type="number" min={0} {...register("travelTimeMin", { valueAsNumber: true })} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-contact">Site Contact Name</Label>
              <Input id="job-contact" {...register("siteContactName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-contact-phone">Site Contact Phone</Label>
              <Input id="job-contact-phone" {...register("siteContactPhone")} />
            </div>
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Notes</h3>
          <Textarea placeholder="Internal notes..." rows={3} {...register("notes")} />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? (job ? "Saving..." : "Adding...")
            : (job ? "Save Changes" : "Add Job")}
        </Button>
      </DialogFooter>
    </form>
  );
}
