import type { Additive, Customer, Job, Mix, OrderCreateInput, OrderListViewModel, Plant } from "@dcop/types";
import { useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DialogFooter } from "@/components/ui/dialog";
import { emptyToNull, nanToNull } from "@/lib/form-utils";
import { offsetDateStr, datetimeLocalToUtc } from "@/lib/format";
import { useTenantSettings } from "@/hooks/use-tenant-settings";

const orderTypeOptions = [
  { value: "standard", label: "Standard" },
  { value: "will_call", label: "Will Call" },
];

const priorityOptions = [
  { value: "normal", label: "Normal" },
  { value: "rush", label: "Rush" },
  { value: "hot_load", label: "Hot Load" },
];

const quantityUnitOptions = [
  { value: "yd", label: "Cubic Yards (yd)" },
  { value: "tons", label: "Tons" },
];

const pourTypeOptions = [
  { value: "", label: "None" },
  { value: "flatwork", label: "Flatwork" },
  { value: "structural", label: "Structural" },
  { value: "foundation", label: "Foundation" },
  { value: "walls", label: "Walls" },
  { value: "paving", label: "Paving" },
  { value: "grout", label: "Grout" },
  { value: "other", label: "Other" },
];

const placementMethodOptions = [
  { value: "", label: "None" },
  { value: "direct", label: "Direct" },
  { value: "boom_pump", label: "Boom Pump" },
  { value: "line_pump", label: "Line Pump" },
  { value: "conveyor", label: "Conveyor" },
  { value: "bucket", label: "Bucket" },
  { value: "other", label: "Other" },
];

/**
 * Extract HH:MM time string from a Date in a given timezone.
 */
function utcToTimeStr(date: Date, timezone?: string | null): string {
  const opts: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...(timezone ? { timeZone: timezone } : {}),
  };
  const parts = new Intl.DateTimeFormat("en-US", opts).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${hour}:${get("minute")}`;
}

interface OrderFormValues {
  customerId: string;
  jobId: string;
  plantId: string;
  mixId: string;
  orderType: string;
  quantityOrdered: number;
  quantityUnit: string;
  loadSize: string;
  loadSpacingMin: string;
  pourType: string;
  placementMethod: string;
  deliveryDate: string;
  requestedTime: string; // HH:MM
  priority: string;
  siteContactName: string;
  siteContactPhone: string;
  poNumber: string;
  quoteId: string;
  specialInstructions: string;
  notes: string;
}

interface OrderFormProps {
  order?: OrderListViewModel;
  customers: Customer[];
  jobs: Job[];
  mixes: Mix[];
  additives: Additive[];
  plants: Plant[];
  onSubmit: (values: OrderCreateInput) => Promise<void> | void;
  onCancel: () => void;
}

export function OrderForm({ order, customers, jobs, mixes, additives, plants, onSubmit, onCancel }: OrderFormProps) {
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<OrderFormValues>({
    defaultValues: {
      customerId: order?.customerId ?? "",
      jobId: order?.jobId ?? "",
      plantId: order?.plantId ?? "",
      mixId: order?.mixId ?? "",
      orderType: order?.orderType ?? "standard",
      quantityOrdered: order?.quantityOrdered ?? 10,
      quantityUnit: order?.quantityUnit ?? "yd",
      loadSize: order?.loadSize?.toString() ?? "",
      loadSpacingMin: order?.loadSpacingMin?.toString() ?? "",
      pourType: order?.pourType ?? "",
      placementMethod: order?.placementMethod ?? "",
      deliveryDate: order?.deliveryDate ?? offsetDateStr(1, tz),
      requestedTime: order?.requestedTime
        ? utcToTimeStr(order.requestedTime, tz)
        : "06:00",
      priority: order?.priority ?? "normal",
      siteContactName: order?.siteContactName ?? "",
      siteContactPhone: order?.siteContactPhone ?? "",
      poNumber: order?.poNumber ?? "",
      quoteId: order?.quoteId ?? "",
      specialInstructions: order?.specialInstructions ?? "",
      notes: order?.notes ?? "",
    },
  });

  const selectedCustomerId = watch("customerId");

  // Filter jobs by selected customer
  const filteredJobs = useMemo(
    () => (selectedCustomerId ? jobs.filter((j) => j.customerId === selectedCustomerId) : jobs),
    [jobs, selectedCustomerId],
  );

  // Filter mixes to active only
  const activeMixes = useMemo(() => mixes.filter((m) => m.status === "active"), [mixes]);

  async function handleFormSubmit(values: OrderFormValues) {
    // Combine deliveryDate + requestedTime (HH:MM) into a full datetime
    const datetimeLocal = `${values.deliveryDate}T${values.requestedTime}`;
    await onSubmit({
      customerId: values.customerId,
      jobId: values.jobId,
      plantId: values.plantId,
      mixId: values.mixId,
      orderType: values.orderType as OrderCreateInput["orderType"],
      quantityOrdered: values.quantityOrdered,
      quantityUnit: values.quantityUnit as OrderCreateInput["quantityUnit"],
      loadSize: nanToNull(values.loadSize ? Number(values.loadSize) : NaN),
      loadSpacingMin: nanToNull(values.loadSpacingMin ? Number(values.loadSpacingMin) : NaN),
      pourType: (emptyToNull(values.pourType) as OrderCreateInput["pourType"]) ?? undefined,
      placementMethod: (emptyToNull(values.placementMethod) as OrderCreateInput["placementMethod"]) ?? undefined,
      deliveryDate: values.deliveryDate,
      requestedTime: datetimeLocalToUtc(datetimeLocal, tz),
      priority: values.priority as OrderCreateInput["priority"],
      siteContactName: emptyToNull(values.siteContactName),
      siteContactPhone: emptyToNull(values.siteContactPhone),
      poNumber: emptyToNull(values.poNumber),
      quoteId: emptyToNull(values.quoteId),
      specialInstructions: emptyToNull(values.specialInstructions),
      notes: emptyToNull(values.notes),
    } as OrderCreateInput);
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
      <div className="space-y-5 px-1">
        {/* Customer, Job & Plant */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Customer, Job & Plant
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ord-customer">Customer *</Label>
              <Controller
                name="customerId"
                control={control}
                rules={{ required: "Required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-customer"><SelectValue placeholder="Select customer" /></SelectTrigger>
                    <SelectContent>
                      {customers.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name} ({c.code})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.customerId && <p className="text-sm text-destructive">{errors.customerId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-job">Job *</Label>
              <Controller
                name="jobId"
                control={control}
                rules={{ required: "Required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-job"><SelectValue placeholder="Select job" /></SelectTrigger>
                    <SelectContent>
                      {filteredJobs.map((j) => (
                        <SelectItem key={j.id} value={j.id}>{j.name} ({j.code})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.jobId && <p className="text-sm text-destructive">{errors.jobId.message}</p>}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ord-plant">Plant *</Label>
              <Controller
                name="plantId"
                control={control}
                rules={{ required: "Required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-plant"><SelectValue placeholder="Select plant" /></SelectTrigger>
                    <SelectContent>
                      {plants.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.plantId && <p className="text-sm text-destructive">{errors.plantId.message}</p>}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ord-site-contact">Site Contact</Label>
              <Input id="ord-site-contact" placeholder="Contact name" {...register("siteContactName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-site-phone">Site Phone</Label>
              <Input id="ord-site-phone" placeholder="(555) 123-4567" {...register("siteContactPhone")} />
            </div>
          </div>
        </div>

        {/* Product */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Product
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ord-mix">Mix Design *</Label>
              <Controller
                name="mixId"
                control={control}
                rules={{ required: "Required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-mix"><SelectValue placeholder="Select mix" /></SelectTrigger>
                    <SelectContent>
                      {activeMixes.map((m) => (
                        <SelectItem key={m.id} value={m.id}>{m.code} — {m.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.mixId && <p className="text-sm text-destructive">{errors.mixId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-order-type">Order Type</Label>
              <Controller
                name="orderType"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-order-type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {orderTypeOptions.map((o) => (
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
              <Label htmlFor="ord-pour-type">Pour Type</Label>
              <Controller
                name="pourType"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || ""} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-pour-type"><SelectValue placeholder="None" /></SelectTrigger>
                    <SelectContent>
                      {pourTypeOptions.map((o) => (
                        <SelectItem key={o.value || "__empty"} value={o.value || "__empty"}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-placement">Placement Method</Label>
              <Controller
                name="placementMethod"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || ""} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-placement"><SelectValue placeholder="None" /></SelectTrigger>
                    <SelectContent>
                      {placementMethodOptions.map((o) => (
                        <SelectItem key={o.value || "__empty"} value={o.value || "__empty"}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </div>

        {/* Quantity */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Quantity
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ord-qty">Quantity Ordered *</Label>
              <Input
                id="ord-qty"
                type="number"
                min={0}
                step="any"
                {...register("quantityOrdered", { required: "Required", valueAsNumber: true })}
              />
              {errors.quantityOrdered && <p className="text-sm text-destructive">{errors.quantityOrdered.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-unit">Unit</Label>
              <Controller
                name="quantityUnit"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-unit"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {quantityUnitOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-load-size">Load Size</Label>
              <Input id="ord-load-size" type="number" min={0} step="any" placeholder="e.g. 10" {...register("loadSize")} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ord-spacing">Load Spacing (min)</Label>
              <Input id="ord-spacing" type="number" min={1} max={240} placeholder="e.g. 15" {...register("loadSpacingMin")} />
            </div>
          </div>
        </div>

        {/* Scheduling */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Scheduling
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ord-date">Delivery Date *</Label>
              <Input id="ord-date" type="date" {...register("deliveryDate", { required: "Required" })} />
              {errors.deliveryDate && <p className="text-sm text-destructive">{errors.deliveryDate.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-time">Requested Time *</Label>
              <Input id="ord-time" type="time" {...register("requestedTime", { required: "Required" })} />
              {errors.requestedTime && <p className="text-sm text-destructive">{errors.requestedTime.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-priority">Priority</Label>
              <Controller
                name="priority"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-priority"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {priorityOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </div>

        {/* Commercial */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Commercial
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ord-po">PO Number</Label>
              <Input id="ord-po" placeholder="Purchase order #" {...register("poNumber")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-quote">Quote ID</Label>
              <Input id="ord-quote" placeholder="Quote reference" {...register("quoteId")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ord-instructions">Special Instructions</Label>
            <Textarea id="ord-instructions" placeholder="Driver instructions, site notes..." rows={2} {...register("specialInstructions")} />
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Notes</h3>
          <Textarea placeholder="Internal notes..." rows={2} {...register("notes")} />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? (order ? "Saving..." : "Creating...")
            : (order ? "Save Changes" : "Create Order")}
        </Button>
      </DialogFooter>
    </form>
  );
}
