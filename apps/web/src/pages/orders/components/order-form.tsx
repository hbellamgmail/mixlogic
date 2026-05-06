import type { Additive, Customer, Extra, Mix, OrderCreateInput, OrderDetailViewModel, OrderListViewModel, Plant, Project } from "@dcop/types";
import { useMemo } from "react";
import { useForm, Controller, useFieldArray } from "react-hook-form";
import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SheetFooter } from "@/components/ui/sheet";
import { emptyToNull } from "@/lib/form-utils";
import { offsetDateStr, datetimeLocalToUtc } from "@/lib/format";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { trpc } from "@/lib/trpc";

const orderTypeOptions = [
  { value: "standard", label: "Standard" },
  { value: "will_call", label: "Will Call" },
];

const priorityOptions = [
  { value: "normal", label: "Normal" },
  { value: "rush", label: "Rush" },
  { value: "hot_load", label: "Hot Load" },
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

type LineTypeKey = "primary" | "extra" | "additive";

interface LineFormRow {
  lineType: LineTypeKey;
  productId: string;
  orderQty: number | "";
  unit: string;
  /**
   * Stable react-hook-form field.id of the parent primary line.
   * Required for additive rows. Optional for extra rows ("" = standalone).
   * Always "" for primary rows.
   */
  parentRef: string;
}

interface OrderFormValues {
  customerId: string;
  projectId: string;
  plantId: string;
  lines: LineFormRow[];
  orderType: string;
  quantityOrdered: number;
  loadSize: number;
  loadSpacingMin: number;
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

const LINE_TYPE_OPTIONS: { value: LineTypeKey; label: string }[] = [
  { value: "primary",  label: "Primary (Mix)" },
  { value: "extra",    label: "Extra" },
  { value: "additive", label: "Additive" },
];

const DEFAULT_UNIT_BY_TYPE: Record<LineTypeKey, string> = {
  primary:  "yd",
  extra:    "load",
  additive: "yd",
};

interface OrderFormProps {
  /**
   * Optional existing order. If editing, prefer OrderDetailViewModel so we can
   * pre-fill the primary mix from the loaded order_lines.
   */
  order?: OrderListViewModel | OrderDetailViewModel;
  customers: Customer[];
  projects: Project[];
  mixes: Mix[];
  additives: Additive[];
  extras?: Extra[];
  plants: Plant[];
  onSubmit: (values: OrderCreateInput) => Promise<void> | void;
  onCancel: () => void;
}

export function OrderForm({ order, customers, projects, mixes, additives, extras = [], plants, onSubmit, onCancel }: OrderFormProps) {
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  // Seed lines from existing order detail (when editing) or with one empty primary line.
  const initialLines: LineFormRow[] = useMemo(() => {
    const orderDetail = order as Partial<OrderDetailViewModel> | undefined;
    if (orderDetail?.lines && orderDetail.lines.length > 0) {
      return orderDetail.lines.map((l) => ({
        lineType: l.lineType,
        productId: l.productId,
        orderQty: l.orderQty ?? "",
        unit: l.unit,
        parentRef: "", // editing existing lines: parent linkage isn't editable here yet
      }));
    }
    return [{ lineType: "primary", productId: "", orderQty: "", unit: "yd", parentRef: "" }];
  }, [order]);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OrderFormValues>({
    defaultValues: {
      customerId: order?.customerId ?? "",
      projectId: order?.projectId ?? "",
      plantId: order?.plantId ?? "",
      lines: initialLines,
      orderType: order?.orderType ?? "standard",
      quantityOrdered: order?.quantityOrdered ?? 10,
      loadSize: order?.loadSize ?? 10,
      loadSpacingMin: order?.loadSpacingMin ?? 15,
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

  const { fields: lineFields, append: appendLine, remove: removeLine } = useFieldArray({ control, name: "lines" });

  const selectedCustomerId = watch("customerId");
  const selectedProjectId = watch("projectId");
  const watchedLines = watch("lines");

  // Filter projects by selected customer
  const filteredProjects = useMemo(
    () => (selectedCustomerId ? projects.filter((p) => p.customerId === selectedCustomerId) : projects),
    [projects, selectedCustomerId],
  );

  const activeMixes = useMemo(() => mixes.filter((m) => m.status === "active"), [mixes]);
  const activeAdditives = useMemo(() => additives.filter((a) => a.status === "active"), [additives]);
  const activeExtras = useMemo(() => extras.filter((e) => e.status === "active"), [extras]);

  // Phase 1: restrict order line products to what's already on the project's bid.
  // Operators must add the product to the project's Sold Products tab first.
  const projectLinesQuery = trpc.project.listLines.useQuery(
    { projectId: selectedProjectId },
    { enabled: !!selectedProjectId },
  );
  const projectLines = projectLinesQuery.data ?? [];

  // Lookup helpers to render labels
  const mixById = useMemo(() => {
    const m = new Map<string, Mix>();
    for (const x of activeMixes) m.set(x.id, x);
    return m;
  }, [activeMixes]);
  const additiveById = useMemo(() => {
    const m = new Map<string, Additive>();
    for (const x of activeAdditives) m.set(x.id, x);
    return m;
  }, [activeAdditives]);
  const extraById = useMemo(() => {
    const m = new Map<string, Extra>();
    for (const x of activeExtras) m.set(x.id, x);
    return m;
  }, [activeExtras]);

  function productOptions(lineType: LineTypeKey): { id: string; label: string; unit?: string; price?: number }[] {
    // Map order_line.lineType ('primary'|'extra'|'additive') to project_line.line_type ('mix'|'extra'|'additive')
    const projectLineType = lineType === "primary" ? "mix" : lineType;
    const eligible = projectLines.filter((l) => l.lineType === projectLineType && l.status === "active");

    return eligible.map((l) => {
      let label = l.productId;
      if (lineType === "primary") {
        const m = mixById.get(l.productId);
        label = m ? `${m.code} — ${m.name}` : l.productId;
      } else if (lineType === "additive") {
        const a = additiveById.get(l.productId);
        label = a ? `${a.code} — ${a.name}` : l.productId;
      } else {
        const e = extraById.get(l.productId);
        label = e ? `${e.code} — ${e.name}` : l.productId;
      }
      return { id: l.productId, label: `${label} — $${l.committedUnitPrice.toFixed(2)}/${l.committedUnit}`, unit: l.committedUnit, price: l.committedUnitPrice };
    });
  }

  async function handleFormSubmit(values: OrderFormValues) {
    // Combine deliveryDate + requestedTime (HH:MM) into a full datetime
    const datetimeLocal = `${values.deliveryDate}T${values.requestedTime}`;

    // Build a stable id → final index map after filtering empty rows.
    const filtered = values.lines
      .map((l, originalIdx) => ({ row: l, fieldId: lineFields[originalIdx]?.id ?? "" }))
      .filter((entry) => entry.row.productId && entry.row.productId.length > 0);

    const fieldIdToIndex = new Map<string, number>();
    filtered.forEach((entry, finalIdx) => fieldIdToIndex.set(entry.fieldId, finalIdx));

    const cleanedLines = filtered.map((entry) => ({
      lineType: entry.row.lineType,
      productId: entry.row.productId,
      orderQty: typeof entry.row.orderQty === "number" ? entry.row.orderQty : Number(entry.row.orderQty || 0),
      unit: entry.row.unit || DEFAULT_UNIT_BY_TYPE[entry.row.lineType],
      parentLineRef: entry.row.parentRef ? fieldIdToIndex.get(entry.row.parentRef) ?? null : null,
    }));

    if (cleanedLines.length === 0 || !cleanedLines.some((l) => l.lineType === "primary")) {
      throw new Error("An order needs at least one primary mix line.");
    }
    // Additives must reference a parent primary line
    for (const l of cleanedLines) {
      if (l.lineType === "additive" && (l.parentLineRef == null || cleanedLines[l.parentLineRef]?.lineType !== "primary")) {
        throw new Error("Each additive must be attached to a primary mix line.");
      }
      if (l.lineType === "extra" && l.parentLineRef != null && cleanedLines[l.parentLineRef]?.lineType !== "primary") {
        throw new Error("Extras can only attach to a primary mix line.");
      }
    }

    await onSubmit({
      customerId: values.customerId,
      projectId: values.projectId || undefined,
      plantId: values.plantId,
      lines: cleanedLines,
      orderType: values.orderType as OrderCreateInput["orderType"],
      quantityOrdered: values.quantityOrdered,
      quantityUnit: "yd",
      loadSize: values.loadSize,
      loadSpacingMin: values.loadSpacingMin,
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
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
        {/* Customer, Project & Plant */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Customer, Project & Plant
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
              <Label htmlFor="ord-project">Project *</Label>
              <Controller
                name="projectId"
                control={control}
                rules={{ required: "Required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-project"><SelectValue placeholder="Select project" /></SelectTrigger>
                    <SelectContent>
                      {filteredProjects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name} ({p.code})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.projectId && <p className="text-sm text-destructive">{errors.projectId.message}</p>}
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

        {/* Order Lines */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Order Lines
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => appendLine({ lineType: "extra", productId: "", orderQty: "", unit: "load", parentRef: "" })}
            >
              <Plus className="mr-1 size-3.5" />
              Add Line
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Pick from products committed on this project's bid. To sell something not yet on the bid, add it on the project's Sold Products tab first.
          </p>
          {!selectedProjectId && (
            <p className="text-xs text-amber-500">Select a project above to see available bid items.</p>
          )}

          <div className="space-y-2">
            {lineFields.map((field, index) => {
              const lineType = (watchedLines?.[index]?.lineType ?? "primary") as LineTypeKey;
              const products = productOptions(lineType);
              // Eligible parents: primary rows other than this one, by stable field.id.
              const parentOptions = lineFields
                .map((f, i) => ({ id: f.id, idx: i, type: watchedLines?.[i]?.lineType ?? "primary" }))
                .filter((p) => p.idx !== index && p.type === "primary");
              const parentRequired = lineType === "additive";
              return (
                <div key={field.id} className="space-y-2 rounded-md border p-3">
                  <div className="grid gap-2 sm:grid-cols-[140px_1fr_100px_80px_auto]">
                    {/* Type */}
                    <Controller
                      name={`lines.${index}.lineType`}
                      control={control}
                      render={({ field: typeField }) => (
                        <Select
                          value={typeField.value}
                          onValueChange={(next) => {
                            typeField.onChange(next);
                            // Reset product + unit when type changes; clear parent when becoming primary
                            setValue(`lines.${index}.productId`, "");
                            setValue(`lines.${index}.unit`, DEFAULT_UNIT_BY_TYPE[next as LineTypeKey]);
                            if (next === "primary") setValue(`lines.${index}.parentRef`, "");
                          }}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {LINE_TYPE_OPTIONS.map((o) => (
                              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  {/* Product */}
                  <Controller
                    name={`lines.${index}.productId`}
                    control={control}
                    rules={{ required: "Required" }}
                    render={({ field: productField }) => (
                      <Select
                        value={productField.value}
                        onValueChange={(next) => {
                          productField.onChange(next);
                          // Auto-fill unit from the chosen project_line
                          const picked = products.find((p) => p.id === next);
                          if (picked?.unit) setValue(`lines.${index}.unit`, picked.unit);
                        }}
                        disabled={!selectedProjectId}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={selectedProjectId ? `Select ${lineType}` : "Pick project first"} />
                        </SelectTrigger>
                        <SelectContent>
                          {selectedProjectId && products.length === 0 && (
                            <div className="px-2 py-1 text-xs text-muted-foreground">
                              No {lineType === "primary" ? "mix" : lineType} on this project's bid.
                              Add it via Projects → Sold Products.
                            </div>
                          )}
                          {products.map((p) => (
                            <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {/* Qty */}
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    placeholder="Qty"
                    {...register(`lines.${index}.orderQty`, { valueAsNumber: true })}
                  />
                  {/* Unit */}
                  <Input placeholder="unit" {...register(`lines.${index}.unit`)} />
                  {/* Remove */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeLine(index)}
                    disabled={lineFields.length === 1}
                    aria-label="Remove line"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                  </div>

                  {/* Parent (extra: optional; additive: required) */}
                  {lineType !== "primary" && (
                    <div className="flex items-center gap-3 pl-1 text-xs">
                      <span className="text-muted-foreground">
                        Attach to{parentRequired ? " *" : ""}:
                      </span>
                      <Controller
                        name={`lines.${index}.parentRef`}
                        control={control}
                        rules={parentRequired ? { required: "Additives must attach to a primary mix line" } : undefined}
                        render={({ field: parentField, fieldState }) => (
                          <>
                            <Select
                              value={parentField.value || (parentRequired ? "" : "__standalone")}
                              onValueChange={(next) =>
                                parentField.onChange(next === "__standalone" ? "" : next)
                              }
                            >
                              <SelectTrigger className="h-8 w-auto min-w-[200px]">
                                <SelectValue placeholder={parentRequired ? "Select primary line" : "Standalone"} />
                              </SelectTrigger>
                              <SelectContent>
                                {!parentRequired && (
                                  <SelectItem value="__standalone">Standalone (order-level)</SelectItem>
                                )}
                                {parentOptions.length === 0 && (
                                  <div className="px-2 py-1 text-muted-foreground">
                                    No primary lines yet — add one first.
                                  </div>
                                )}
                                {parentOptions.map((p) => {
                                  const productId = watchedLines?.[p.idx]?.productId;
                                  const mix = productId ? mixById.get(productId) : undefined;
                                  const label = mix
                                    ? `Line ${p.idx + 1}: ${mix.code} — ${mix.name}`
                                    : `Line ${p.idx + 1}: (no mix selected)`;
                                  return (
                                    <SelectItem key={p.id} value={p.id}>{label}</SelectItem>
                                  );
                                })}
                              </SelectContent>
                            </Select>
                            {fieldState.error && (
                              <span className="text-destructive">{fieldState.error.message}</span>
                            )}
                          </>
                        )}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Order Type & Pour */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Pour & Type
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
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
            <div /> {/* spacer */}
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

        {/* Quantity & Loading */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Quantity & Loading
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ord-qty">Qty Ordered (yd) *</Label>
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
              <Label htmlFor="ord-load-size">Load Size (yd) *</Label>
              <Input
                id="ord-load-size"
                type="number"
                min={1}
                max={12}
                step="any"
                {...register("loadSize", { required: "Required", valueAsNumber: true })}
              />
              {errors.loadSize && <p className="text-sm text-destructive">{errors.loadSize.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-spacing">Spacing (min) *</Label>
              <Input
                id="ord-spacing"
                type="number"
                min={5}
                max={240}
                {...register("loadSpacingMin", { required: "Required", valueAsNumber: true })}
              />
              {errors.loadSpacingMin && <p className="text-sm text-destructive">{errors.loadSpacingMin.message}</p>}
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

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? (order ? "Saving..." : "Creating...")
            : (order ? "Save Changes" : "Create Order")}
        </Button>
      </SheetFooter>
    </form>
  );
}
