import type {
  ProjectConfigViewModel,
  ProjectCreateInput,
  ProjectLineCreateInput,
  ProjectLineType,
} from "@dcop/types";
import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SheetFooter } from "@/components/ui/sheet";
import { emptyToNull, nanToNull } from "@/lib/form-utils";

interface ProductOption {
  id: string;
  code?: string | null;
  name: string;
  /** Default unit for this product (e.g. "yd", "load"). */
  defaultUnit?: string;
}

/** Local draft state per line. Strings for inputs; converted on submit. */
interface ProjectLineDraft {
  /** Local React key only. Server assigns the real id. */
  key: string;
  lineType: ProjectLineType;
  productId: string;
  isOpenQty: boolean;
  committedQty: string;
  committedUnit: string;
  committedUnitPrice: string;
  notes: string;
}

function nextDraftKey() {
  return `draft_${Math.random().toString(36).slice(2, 10)}`;
}

function defaultUnitForType(lineType: ProjectLineType): string {
  return lineType === "extra" ? "load" : "yd";
}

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

interface ProjectFormValues {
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

interface ProjectFormProps {
  project?: ProjectConfigViewModel;
  customers: { id: string; name: string }[];
  plants: { id: string; name: string }[];
  mixes: ProductOption[];
  /** Extras catalog for adding extra/fee lines. */
  extras?: ProductOption[];
  /** Additives catalog for adding additive lines. */
  additives?: ProductOption[];
  onSubmit: (values: ProjectCreateInput) => Promise<void> | void;
  onCancel: () => void;
}

export function ProjectForm({
  project,
  customers,
  plants,
  mixes,
  extras = [],
  additives = [],
  onSubmit,
  onCancel,
}: ProjectFormProps) {
  // Committed Products lines (Phase 2). Local state — only used on create; edits to existing
  // projects' lines happen on the detail page via add/update/cancel mutations.
  const [lines, setLines] = useState<ProjectLineDraft[]>([]);

  function addLine(lineType: ProjectLineType) {
    setLines((prev) => [
      ...prev,
      {
        key: nextDraftKey(),
        lineType,
        productId: "",
        isOpenQty: lineType !== "mix", // extras/additives default to open
        committedQty: lineType === "mix" ? "" : "",
        committedUnit: defaultUnitForType(lineType),
        committedUnitPrice: "",
        notes: "",
      },
    ]);
  }

  function updateLine(key: string, patch: Partial<ProjectLineDraft>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function removeLine(key: string) {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }

  function productOptionsFor(lineType: ProjectLineType): ProductOption[] {
    if (lineType === "mix") return mixes;
    if (lineType === "extra") return extras;
    return additives;
  }

  function totalCommittedValue(): number {
    return lines.reduce((sum, l) => {
      if (l.isOpenQty) return sum;
      const qty = parseFloat(l.committedQty);
      const price = parseFloat(l.committedUnitPrice);
      if (Number.isFinite(qty) && Number.isFinite(price)) return sum + qty * price;
      return sum;
    }, 0);
  }

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    defaultValues: {
      name: project?.name ?? "",
      code: project?.code ?? "",
      externalId: project?.externalId ?? "",
      customerId: project?.customerId ?? customers[0]?.id ?? "",
      status: project?.status ?? "active",
      street: project?.siteAddress?.street ?? "",
      city: project?.siteAddress?.city ?? "",
      state: project?.siteAddress?.state ?? "",
      zip: project?.siteAddress?.zip ?? "",
      country: project?.siteAddress?.country ?? "US",
      county: project?.county ?? "",
      accessNotes: project?.accessNotes ?? "",
      maxTruckSize: project?.maxTruckSize ?? "",
      pourType: project?.pourType ?? "",
      placementMethod: project?.placementMethod ?? "",
      segment: project?.segment ?? "",
      defaultMixId: project?.defaultMixId ?? "",
      estimatedVolumeYd: project?.estimatedVolumeYd ?? undefined,
      startDate: project?.startDate ?? "",
      estimatedEndDate: project?.estimatedEndDate ?? "",
      preferredDeliveryWindow: project?.preferredDeliveryWindow ?? "",
      loadSpacingMin: project?.loadSpacingMin ?? undefined,
      poNumber: project?.poNumber ?? "",
      isDotJob: project?.isDotJob ?? false,
      isPrevailingWage: project?.isPrevailingWage ?? false,
      defaultPlantId: project?.defaultPlantId ?? "",
      travelTimeMin: project?.travelTimeMin ?? undefined,
      siteContactName: project?.siteContactName ?? "",
      siteContactPhone: project?.siteContactPhone ?? "",
      notes: project?.notes ?? "",
    },
  });

  async function handleFormSubmit(values: ProjectFormValues) {
    // Build line payload from local state. Skip rows that are obviously incomplete.
    const linePayload: ProjectLineCreateInput[] = lines
      .filter((l) => l.productId && l.committedUnit && l.committedUnitPrice.trim() !== "")
      .map((l) => ({
        lineType: l.lineType,
        productId: l.productId,
        committedQty: l.isOpenQty ? null : (() => {
          const n = parseFloat(l.committedQty);
          return Number.isFinite(n) ? n : null;
        })(),
        committedUnit: l.committedUnit,
        committedUnitPrice: parseFloat(l.committedUnitPrice),
        sourcePriceScope: "override", // MVP: manual entry; auto-fill from rate book is a follow-up
        notes: emptyToNull(l.notes),
      }));

    await onSubmit({
      name: values.name,
      code: emptyToNull(values.code) ?? undefined,
      externalId: emptyToNull(values.externalId) ?? undefined,
      customerId: values.customerId,
      status: values.status as ProjectCreateInput["status"],
      siteAddress: {
        street: values.street.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        zip: values.zip.trim(),
        country: values.country.trim() || "US",
      },
      county: emptyToNull(values.county),
      accessNotes: emptyToNull(values.accessNotes),
      maxTruckSize: (emptyToNull(values.maxTruckSize) as ProjectCreateInput["maxTruckSize"]) ?? undefined,
      pourType: (emptyToNull(values.pourType) as ProjectCreateInput["pourType"]) ?? undefined,
      placementMethod: (emptyToNull(values.placementMethod) as ProjectCreateInput["placementMethod"]) ?? undefined,
      segment: (emptyToNull(values.segment) as ProjectCreateInput["segment"]) ?? undefined,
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
      lines: linePayload,
    } as ProjectCreateInput);
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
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
              <Label htmlFor="job-code">Code</Label>
              <Input id="job-code" placeholder="Auto-generated (e.g. PRJ-00042)" {...register("code")} />
              <p className="text-xs text-muted-foreground">Auto-generated if left blank</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-ext">External ID</Label>
              <Input id="job-ext" placeholder="For external system reference" {...register("externalId")} />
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

        {/* Committed Products (bid lines) — only on create. Edits to existing projects happen on the detail page. */}
        {!project && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Committed Products</h3>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => addLine("mix")}>+ Add Mix</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => addLine("extra")}>+ Add Extra</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => addLine("additive")}>+ Add Additive</Button>
              </div>
            </div>

            {lines.length === 0 ? (
              <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                Add committed mixes, extras, and additives — what we agreed to sell on this project.
              </p>
            ) : (
              <div className="space-y-2">
                {lines.map((line) => {
                  const products = productOptionsFor(line.lineType);
                  return (
                    <div key={line.key} className="rounded-md border p-3">
                      <div className="grid gap-3 sm:grid-cols-12 items-end">
                        <div className="space-y-1 sm:col-span-2">
                          <Label className="text-xs">Type</Label>
                          <Badge variant="secondary" className="capitalize">{line.lineType}</Badge>
                        </div>
                        <div className="space-y-1 sm:col-span-3">
                          <Label className="text-xs">Product *</Label>
                          <Select
                            value={line.productId || "__none"}
                            onValueChange={(v) => updateLine(line.key, { productId: v === "__none" ? "" : v })}
                          >
                            <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none" disabled>Select...</SelectItem>
                              {products.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.code ? `${p.code} — ${p.name}` : p.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <Label className="text-xs">Quantity</Label>
                          {line.isOpenQty ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-9 w-full justify-start"
                              onClick={() => updateLine(line.key, { isOpenQty: false })}
                            >
                              Open / as-needed
                            </Button>
                          ) : (
                            <div className="flex gap-1">
                              <Input
                                type="number"
                                min={0}
                                step="any"
                                placeholder="0"
                                value={line.committedQty}
                                onChange={(e) => updateLine(line.key, { committedQty: e.target.value })}
                              />
                              {line.lineType !== "mix" && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => updateLine(line.key, { isOpenQty: true, committedQty: "" })}
                                  title="Use open / as-needed"
                                >
                                  ∞
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="space-y-1 sm:col-span-1">
                          <Label className="text-xs">Unit</Label>
                          <Input
                            value={line.committedUnit}
                            onChange={(e) => updateLine(line.key, { committedUnit: e.target.value })}
                            placeholder="yd"
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <Label className="text-xs">Unit Price *</Label>
                          <Input
                            type="number"
                            min={0}
                            step="any"
                            placeholder="0.00"
                            value={line.committedUnitPrice}
                            onChange={(e) => updateLine(line.key, { committedUnitPrice: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-1 flex justify-end">
                          <Button type="button" variant="ghost" size="icon" onClick={() => removeLine(line.key)} title="Remove">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <div className="mt-2 space-y-1">
                        <Label className="text-xs">Notes</Label>
                        <Input
                          value={line.notes}
                          onChange={(e) => updateLine(line.key, { notes: e.target.value })}
                          placeholder="e.g. Foundation pour, waived for first 5 loads…"
                        />
                      </div>
                    </div>
                  );
                })}
                <p className="text-right text-sm text-muted-foreground">
                  Total committed value: <span className="font-medium text-foreground">${totalCommittedValue().toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </p>
              </div>
            )}
          </div>
        )}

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

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? (project ? "Saving..." : "Adding...")
            : (project ? "Save Changes" : "Add Project")}
        </Button>
      </SheetFooter>
    </form>
  );
}
