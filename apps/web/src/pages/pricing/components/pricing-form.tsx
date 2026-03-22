import type {
  Additive, Customer, Extra, Job, Mix, Plant,
  PriceConfigViewModel, PriceCreateInput, PriceScope,
} from "@dcop/types";
import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { nanToNull } from "@/lib/form-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

/* ------------------------------------------------------------------ */
/*  Options                                                            */
/* ------------------------------------------------------------------ */

const productTypeOptions = [
  { value: "mix", label: "Mix" },
  { value: "additive", label: "Additive" },
  { value: "extra", label: "Extra" },
];

const scopeOptions = [
  { value: "base", label: "Base (Default)" },
  { value: "area", label: "Area" },
  { value: "plant", label: "Plant" },
  { value: "customer", label: "Customer" },
  { value: "job", label: "Job" },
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

const statusOptions = [
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active" },
];

const methodsWithThreshold = new Set(["per_yd_under", "per_minute", "per_mile"]);

function getThresholdLabel(method: string): string {
  if (method === "per_yd_under") return "Minimum Yards";
  if (method === "per_minute") return "Grace Minutes";
  if (method === "per_mile") return "Included Miles";
  return "Threshold";
}

function getRateLabel(method: string): string {
  if (method === "percentage") return "Rate (%)";
  if (method === "multiplier") return "Multiplier";
  return "Rate ($)";
}

function toDateInputValue(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ */
/*  Form values type                                                   */
/* ------------------------------------------------------------------ */

interface PricingFormValues {
  productType: "mix" | "additive" | "extra";
  productId: string;
  scope: PriceScope;
  scopeId: string;
  pricePerUnit: number | null;
  calcRate: number | null;
  calcMethod: string;
  calcThreshold: number | null;
  waived: boolean;
  minQuantity: number | null;
  effectiveFrom: string;
  effectiveTo: string;
  status: "draft" | "active";
  notes: string;
}

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

interface PricingFormProps {
  price?: PriceConfigViewModel;
  fixedScope?: { scope: PriceScope; scopeId: string };
  mixes: Mix[];
  additives: Additive[];
  extras: Extra[];
  customers?: Customer[];
  jobs?: Job[];
  plants?: Plant[];
  onSubmit: (values: PriceCreateInput) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function PricingForm({
  price,
  fixedScope,
  mixes,
  additives,
  extras,
  customers = [],
  jobs = [],
  plants = [],
  onSubmit,
  onCancel,
  isSubmitting,
}: PricingFormProps) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
  } = useForm<PricingFormValues>({
    defaultValues: price
      ? {
          productType: price.productType,
          productId: price.productId,
          scope: price.scope,
          scopeId: price.scopeId ?? "",
          pricePerUnit: price.pricePerUnit,
          calcRate: price.calcRate,
          calcMethod: price.calcMethod ?? "flat",
          calcThreshold: price.calcThreshold,
          waived: price.waived,
          minQuantity: price.minQuantity,
          effectiveFrom: toDateInputValue(price.effectiveFrom),
          effectiveTo: toDateInputValue(price.effectiveTo),
          status: price.status,
          notes: price.notes ?? "",
        }
      : {
          productType: "mix",
          productId: "",
          scope: fixedScope?.scope ?? "base",
          scopeId: fixedScope?.scopeId ?? "",
          pricePerUnit: null,
          calcRate: null,
          calcMethod: "flat",
          calcThreshold: null,
          waived: false,
          minQuantity: null,
          effectiveFrom: new Date().toISOString().slice(0, 10),
          effectiveTo: "",
          status: "draft",
          notes: "",
        },
  });

  const watchedProductType = useWatch({ control, name: "productType" });
  const watchedScope = useWatch({ control, name: "scope" });
  const watchedCalcMethod = useWatch({ control, name: "calcMethod" });
  const watchedWaived = useWatch({ control, name: "waived" });

  // Clear productId when productType changes
  useEffect(() => {
    if (!price) setValue("productId", "");
  }, [watchedProductType, setValue, price]);

  // Clear scopeId when scope changes (unless fixed)
  useEffect(() => {
    if (!fixedScope && !price) setValue("scopeId", "");
  }, [watchedScope, setValue, fixedScope, price]);

  // Product options based on type
  const productOptions = watchedProductType === "mix"
    ? mixes.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` }))
    : watchedProductType === "additive"
      ? additives.map((a) => ({ value: a.id, label: `${a.code} — ${a.name}` }))
      : extras.map((e) => ({ value: e.id, label: `${e.code} — ${e.name}` }));

  // Scope entity options based on scope
  const scopeEntityOptions = watchedScope === "customer"
    ? customers.map((c) => ({ value: c.id, label: c.name }))
    : watchedScope === "job"
      ? jobs.map((j) => ({ value: j.id, label: `${j.code} — ${j.name}` }))
      : watchedScope === "plant"
        ? plants.map((p) => ({ value: p.id, label: p.name }))
        : [];

  const isExtraProduct = watchedProductType === "extra";
  const showScopeEntity = watchedScope !== "base";
  const hasScopeFixed = !!fixedScope;

  function handleFormSubmit(values: PricingFormValues) {
    onSubmit({
      productType: values.productType,
      productId: values.productId,
      scope: values.scope,
      scopeId: values.scope === "base" ? null : (values.scopeId || null),
      pricePerUnit: !isExtraProduct ? nanToNull(values.pricePerUnit) : null,
      calcRate: isExtraProduct && !values.waived ? nanToNull(values.calcRate) : null,
      calcMethod: isExtraProduct ? values.calcMethod as any : null,
      calcThreshold: isExtraProduct ? nanToNull(values.calcThreshold) : null,
      waived: values.waived,
      minQuantity: nanToNull(values.minQuantity),
      effectiveFrom: new Date(values.effectiveFrom),
      effectiveTo: values.effectiveTo ? new Date(values.effectiveTo) : null,
      status: values.status,
      notes: values.notes.trim() || null,
    });
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      <div className="space-y-6 px-1">
        {/* Product */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Product Type</Label>
              <Controller
                control={control}
                name="productType"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={!!price}>
                    <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      {productTypeOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label>Product</Label>
              <Controller
                control={control}
                name="productId"
                rules={{ required: "Product is required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={!!price}>
                    <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                    <SelectContent>
                      {productOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </div>

        {/* Scope */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Scope</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Pricing Level</Label>
              <Controller
                control={control}
                name="scope"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={hasScopeFixed}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {scopeOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            {showScopeEntity && (
              <div className="space-y-2">
                <Label>{watchedScope === "customer" ? "Customer" : watchedScope === "job" ? "Job" : watchedScope === "plant" ? "Plant" : "Entity"}</Label>
                <Controller
                  control={control}
                  name="scopeId"
                  rules={{ required: "Scope entity is required" }}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange} disabled={hasScopeFixed}>
                      <SelectTrigger><SelectValue placeholder={`Select ${watchedScope}`} /></SelectTrigger>
                      <SelectContent>
                        {scopeEntityOptions.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            )}
          </div>
        </div>

        {/* Pricing — Mix / Additive */}
        {!isExtraProduct && (
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pricing</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pricePerUnit">Price Per Unit ($)</Label>
                <Input
                  id="pricePerUnit"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  {...register("pricePerUnit", {
                    setValueAs: (v) => (v === "" ? null : Number(v)),
                    required: "Price is required",
                    min: { value: 0, message: "Must be 0 or greater" },
                  })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Pricing — Extra */}
        {isExtraProduct && (
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pricing</p>
            <div className="flex items-center gap-3 mb-3">
              <Controller
                control={control}
                name="waived"
                render={({ field }) => (
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                )}
              />
              <Label>Waive this fee at this scope</Label>
            </div>
            {!watchedWaived && (
              <>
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
                      {...register("calcRate", {
                        setValueAs: (v) => (v === "" ? null : Number(v)),
                        required: "Rate is required",
                        min: { value: 0, message: "Must be 0 or greater" },
                      })}
                    />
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
                      {...register("calcThreshold", {
                        setValueAs: (v) => (v === "" ? null : Number(v)),
                      })}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Volume Tier */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Volume Tier</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="minQuantity">Minimum Quantity (yd)</Label>
              <Input
                id="minQuantity"
                type="number"
                step="0.01"
                min="0"
                placeholder="Optional"
                {...register("minQuantity", {
                  setValueAs: (v) => (v === "" ? null : Number(v)),
                })}
              />
              <p className="text-xs text-muted-foreground">Leave empty for default tier</p>
            </div>
          </div>
        </div>

        {/* Effective Dates */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Effective Dates</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="effectiveFrom">From</Label>
              <Input
                id="effectiveFrom"
                type="date"
                {...register("effectiveFrom", { required: "Effective date is required" })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="effectiveTo">To (optional)</Label>
              <Input
                id="effectiveTo"
                type="date"
                {...register("effectiveTo")}
              />
              <p className="text-xs text-muted-foreground">Leave empty for open-ended</p>
            </div>
          </div>
        </div>

        {/* Status & Notes */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status & Notes</p>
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
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="e.g. 2026 annual contract, competitive bid"
              rows={2}
              {...register("notes")}
            />
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : price ? "Save Changes" : "Add Price"}
        </Button>
      </DialogFooter>
    </form>
  );
}
