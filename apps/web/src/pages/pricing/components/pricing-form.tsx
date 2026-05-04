import type {
  Additive,
  Area,
  Customer,
  Extra,
  Mix,
  Plant,
  PriceConfigViewModel,
  PriceCreateInput,
  PriceScope,
  Project,
} from "@dcop/types";
import { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { nanToNull } from "@/lib/form-utils";
import { dateOnlyStr, dateOnlyToUtcDate, localDateStr } from "@/lib/format";
import type { PricingSubmitError } from "./pricing-submit-error";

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
  { value: "project", label: "Project" },
];

const calcMethodOptions = [
  { value: "flat", label: "Flat ($)" },
  { value: "per_yd", label: "Per Yard ($/yd)" },
  { value: "per_yd_under", label: "Per Yd Under Min ($/yd)" },
  { value: "per_minute", label: "Per Minute ($/min)" },
  { value: "per_mile", label: "Per Mile ($/mi)" },
  { value: "multiplier", label: "Multiplier (x)" },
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

function getScopeEntityLabel(scope: PriceScope): string {
  if (scope === "area") return "Area";
  if (scope === "plant") return "Plant";
  if (scope === "customer") return "Customer";
  if (scope === "project") return "Project";
  return "Scope";
}

function toDateInputValue(date: Date | string | null | undefined): string {
  if (!date) return "";
  return dateOnlyStr(date);
}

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
  effectiveFrom: string;
  effectiveTo: string;
  status: "draft" | "active";
  notes: string;
}

interface PricingFormProps {
  price?: PriceConfigViewModel;
  fixedScope?: { scope: PriceScope; scopeId: string; label?: string };
  mixes: Mix[];
  additives: Additive[];
  extras: Extra[];
  areas?: Area[];
  customers?: Customer[];
  projects?: Project[];
  plants?: Plant[];
  onSubmit: (values: PriceCreateInput) => void;
  onCancel: () => void;
  isSubmitting: boolean;
  submitError?: PricingSubmitError | null;
  onClearSubmitError?: () => void;
}

export function PricingForm({
  price,
  fixedScope,
  mixes,
  additives,
  extras,
  areas = [],
  customers = [],
  projects = [],
  plants = [],
  onSubmit,
  onCancel,
  isSubmitting,
  submitError = null,
  onClearSubmitError,
}: PricingFormProps) {
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting: isFormSubmitting },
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
          effectiveFrom: localDateStr(tz),
          effectiveTo: "",
          status: "draft",
          notes: "",
        },
  });

  const watchedProductType = useWatch({ control, name: "productType" });
  const watchedScope = useWatch({ control, name: "scope" });
  const watchedCalcMethod = useWatch({ control, name: "calcMethod" });
  const watchedWaived = useWatch({ control, name: "waived" });
  const watchedStatus = useWatch({ control, name: "status" });
  const watchedValues = useWatch({ control });

  useEffect(() => {
    if (!price) setValue("productId", "");
  }, [watchedProductType, setValue, price]);

  useEffect(() => {
    if (!fixedScope && !price) setValue("scopeId", "");
  }, [watchedScope, setValue, fixedScope, price]);

  useEffect(() => {
    if (submitError) {
      bodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [submitError]);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (submitError) {
      onClearSubmitError?.();
    }
  }, [watchedValues]);

  const productOptions = watchedProductType === "mix"
    ? mixes.map((mix) => ({ value: mix.id, label: `${mix.code} — ${mix.name}` }))
    : watchedProductType === "additive"
      ? additives.map((additive) => ({ value: additive.id, label: `${additive.code} — ${additive.name}` }))
      : extras.map((extra) => ({ value: extra.id, label: `${extra.code} — ${extra.name}` }));

  const scopeEntityOptions = watchedScope === "area"
    ? areas.map((area) => ({ value: area.id, label: area.name }))
    : watchedScope === "customer"
      ? customers.map((customer) => ({ value: customer.id, label: customer.name }))
      : watchedScope === "project"
        ? projects.map((project) => ({ value: project.id, label: `${project.code} — ${project.name}` }))
        : watchedScope === "plant"
          ? plants.map((plant) => ({ value: plant.id, label: plant.name }))
          : [];

  const isExtraProduct = watchedProductType === "extra";
  const showScopeEntity = watchedScope !== "base";
  const hasScopeFixed = !!fixedScope;
  const isIdentityLocked = !!price;
  const submitDisabled = isSubmitting || isFormSubmitting;
  const scopeEntityLabel = getScopeEntityLabel(watchedScope);
  const fixedScopeValue = fixedScope?.label ?? fixedScope?.scopeId ?? null;

  function handleFormSubmit(values: PricingFormValues) {
    onSubmit({
      productType: values.productType,
      productId: values.productId,
      scope: values.scope,
      scopeId: values.scope === "base" ? null : (values.scopeId || null),
      pricePerUnit: !isExtraProduct ? nanToNull(values.pricePerUnit) : null,
      calcRate: isExtraProduct && !values.waived ? nanToNull(values.calcRate) : null,
      calcMethod: isExtraProduct ? (values.calcMethod as PriceCreateInput["calcMethod"]) : null,
      calcThreshold: isExtraProduct ? nanToNull(values.calcThreshold) : null,
      waived: values.waived,
      effectiveFrom: dateOnlyToUtcDate(values.effectiveFrom),
      effectiveTo: values.effectiveTo ? dateOnlyToUtcDate(values.effectiveTo) : null,
      status: values.status,
      notes: values.notes.trim() || null,
    });
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div ref={bodyRef} className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
        {submitError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3">
            <div className="flex gap-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <div className="space-y-2">
                <div>
                  <p className="text-sm font-medium">{submitError.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{submitError.message}</p>
                </div>
                {submitError.kind === "overlap" && watchedStatus === "active" && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground">
                      Keep only one active rule for this pricing bucket at a time.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setValue("status", "draft", { shouldDirty: true, shouldTouch: true });
                        onClearSubmitError?.();
                      }}
                    >
                      Set Status To Draft
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {hasScopeFixed && fixedScopeValue && (
          <div className="rounded-lg border bg-muted/40 px-4 py-3">
            <p className="text-sm font-medium">{getScopeEntityLabel(fixedScope.scope)} Override</p>
            <p className="mt-1 text-sm text-muted-foreground">
              This price applies only to {getScopeEntityLabel(fixedScope.scope).toLowerCase()}{" "}
              <span className="font-medium text-foreground">{fixedScopeValue}</span>.
            </p>
          </div>
        )}

        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Product</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Product Type</Label>
              <Controller
                control={control}
                name="productType"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={isIdentityLocked}>
                    <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      {productTypeOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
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
                  <Select value={field.value} onValueChange={field.onChange} disabled={isIdentityLocked}>
                    <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                    <SelectContent>
                      {productOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.productId && <p className="text-sm text-destructive">{errors.productId.message}</p>}
            </div>
          </div>
          {isIdentityLocked && (
            <p className="text-xs text-muted-foreground">
              Product and scope are locked after a pricing rule is created. Create a new rule if the identity changes.
            </p>
          )}
        </div>

        {!hasScopeFixed && (
          <div className="space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Scope</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Pricing Level</Label>
                <Controller
                  control={control}
                  name="scope"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange} disabled={isIdentityLocked}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {scopeOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              {showScopeEntity && (
                <div className="space-y-2">
                  <Label>{scopeEntityLabel}</Label>
                  <Controller
                    control={control}
                    name="scopeId"
                    rules={{ required: "Scope entity is required" }}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={isIdentityLocked || scopeEntityOptions.length === 0}
                      >
                        <SelectTrigger><SelectValue placeholder={`Select ${watchedScope}`} /></SelectTrigger>
                        <SelectContent>
                          {scopeEntityOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.scopeId && <p className="text-sm text-destructive">{errors.scopeId.message}</p>}
                  {scopeEntityOptions.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      No {scopeEntityLabel.toLowerCase()} options are available yet.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {!isExtraProduct && (
          <div className="space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Pricing</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="pricePerUnit">Price Per Unit ($)</Label>
                <Input
                  id="pricePerUnit"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  {...register("pricePerUnit", {
                    setValueAs: (value) => (value === "" ? null : Number(value)),
                    required: "Price is required",
                    min: { value: 0, message: "Must be 0 or greater" },
                  })}
                />
                {errors.pricePerUnit && <p className="text-sm text-destructive">{errors.pricePerUnit.message}</p>}
              </div>
            </div>
          </div>
        )}

        {isExtraProduct && (
          <div className="space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Pricing</h3>
            <div className="flex items-center gap-3">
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
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Calc Method</Label>
                    <Controller
                      control={control}
                      name="calcMethod"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {calcMethodOptions.map((option) => (
                              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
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
                        setValueAs: (value) => (value === "" ? null : Number(value)),
                        required: "Rate is required",
                        min: { value: 0, message: "Must be 0 or greater" },
                      })}
                    />
                    {errors.calcRate && <p className="text-sm text-destructive">{errors.calcRate.message}</p>}
                  </div>
                </div>

                {methodsWithThreshold.has(watchedCalcMethod) && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="calcThreshold">{getThresholdLabel(watchedCalcMethod)}</Label>
                      <Input
                        id="calcThreshold"
                        type="number"
                        step="0.01"
                        min="0"
                        {...register("calcThreshold", {
                          setValueAs: (value) => (value === "" ? null : Number(value)),
                        })}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Effective Dates</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="effectiveFrom">From</Label>
              <Input
                id="effectiveFrom"
                type="date"
                {...register("effectiveFrom", { required: "Effective date is required" })}
              />
              {errors.effectiveFrom && <p className="text-sm text-destructive">{errors.effectiveFrom.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="effectiveTo">To (optional)</Label>
              <Input
                id="effectiveTo"
                type="date"
                {...register("effectiveTo")}
              />
              <p className="text-xs text-muted-foreground">Leave empty for an open-ended rule.</p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Status & Notes</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Status</Label>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-xs text-muted-foreground">
                Only active rules participate in price resolution.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="e.g. 2026 annual contract, plant-specific premium, waived per agreement"
              rows={3}
              {...register("notes")}
            />
          </div>
        </div>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={submitDisabled}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitDisabled}>
          {submitDisabled ? "Saving..." : price ? "Save Changes" : "Add Price"}
        </Button>
      </SheetFooter>
    </form>
  );
}
