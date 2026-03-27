import type { MaterialConfigViewModel, MaterialCreateInput, MaterialType } from "@dcop/types";
import { getUomConversionFactor } from "@dcop/types";
import { useState } from "react";
import { emptyToNull } from "@/lib/form-utils";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";

/* ------------------------------------------------------------------ */
/*  Type options                                                       */
/* ------------------------------------------------------------------ */

const materialTypeOptions = [
  { value: "cement", label: "Cement" },
  { value: "coarse_aggregate", label: "Coarse Aggregate" },
  { value: "fine_aggregate", label: "Fine Aggregate" },
  { value: "water", label: "Water" },
  { value: "admixture", label: "Admixture" },
  { value: "scm", label: "SCM (Supplementary Cementitious)" },
  { value: "fiber", label: "Fiber" },
  { value: "pigment", label: "Pigment" },
];

/** Suggested sub-types per material type */
const subTypeOptions: Record<string, string[]> = {
  cement: ["Type I", "Type I/II", "Type II", "Type III", "Type V", "Type IL", "Type IS", "Type IP", "White"],
  scm: ["Fly Ash Class C", "Fly Ash Class F", "Slag Grade 100", "Slag Grade 120", "Silica Fume", "Metakaolin"],
  coarse_aggregate: ["#4", "#5", "#56", "#57", "#67", "#7", "#8", "#89", "Lightweight"],
  fine_aggregate: ["Natural Sand", "Manufactured Sand", "Blended Sand"],
  water: ["Batch Water", "Reclaimed Water", "Ice"],
  admixture: ["Type A (WR)", "Type B (Retarder)", "Type C (Accelerator)", "Type D (WR+Retard)", "Type F (HRWR)", "Type G (HRWR+Retard)", "AEA", "Corrosion Inhibitor", "SRA", "VMA", "Hydration Stabilizer"],
  fiber: ["Synthetic Micro", "Synthetic Macro", "Steel", "Glass"],
  pigment: ["Iron Oxide Red", "Iron Oxide Yellow", "Iron Oxide Black", "Iron Oxide Brown", "Carbon Black", "Titanium Dioxide", "Chromium Oxide Green"],
};

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

/* ------------------------------------------------------------------ */
/*  Smart UOM defaults per material type                               */
/* ------------------------------------------------------------------ */

interface UomDefaults {
  batchUom: string;
  inventoryUom: string;
  dosageUom: string;
  purchaseUom: string;
}

const uomDefaultsByType: Record<string, UomDefaults> = {
  cement:           { batchUom: "lbs",   inventoryUom: "tons", dosageUom: "lbs/yd",    purchaseUom: "tons" },
  scm:              { batchUom: "lbs",   inventoryUom: "tons", dosageUom: "lbs/yd",    purchaseUom: "tons" },
  coarse_aggregate: { batchUom: "lbs",   inventoryUom: "tons", dosageUom: "lbs/yd",    purchaseUom: "tons" },
  fine_aggregate:   { batchUom: "lbs",   inventoryUom: "tons", dosageUom: "lbs/yd",    purchaseUom: "tons" },
  water:            { batchUom: "lbs",   inventoryUom: "gal",  dosageUom: "gal/yd",    purchaseUom: "gal" },
  admixture:        { batchUom: "fl_oz", inventoryUom: "gal",  dosageUom: "fl_oz/cwt", purchaseUom: "gal" },
  fiber:            { batchUom: "lbs",   inventoryUom: "lbs",  dosageUom: "lbs/yd",    purchaseUom: "lbs" },
  pigment:          { batchUom: "lbs",   inventoryUom: "lbs",  dosageUom: "lbs/yd",    purchaseUom: "lbs" },
};

const batchUomOptions = [
  { value: "lbs", label: "Pounds (lbs)" },
  { value: "fl_oz", label: "Fluid Ounces (fl oz)" },
  { value: "gal", label: "Gallons (gal)" },
  { value: "oz", label: "Ounces (oz)" },
];

const inventoryUomOptions = [
  { value: "tons", label: "Tons" },
  { value: "gal", label: "Gallons (gal)" },
  { value: "lbs", label: "Pounds (lbs)" },
  { value: "bags", label: "Bags" },
];

const dosageUomOptions = [
  { value: "lbs/yd", label: "lbs/yd\u00B3" },
  { value: "fl_oz/cwt", label: "fl oz/cwt" },
  { value: "gal/yd", label: "gal/yd\u00B3" },
  { value: "pct_cement", label: "% of cement" },
];

const purchaseUomOptions = [
  { value: "tons", label: "Tons" },
  { value: "gal", label: "Gallons (gal)" },
  { value: "lbs", label: "Pounds (lbs)" },
  { value: "bags", label: "Bags" },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

interface MaterialFormProps {
  material?: MaterialConfigViewModel;
  onSubmit: (values: MaterialCreateInput) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

export function MaterialForm({ material, onSubmit, onCancel, isSubmitting }: MaterialFormProps) {
  const isEdit = !!material;
  const defaults = uomDefaultsByType[material?.materialType ?? "cement"] ?? uomDefaultsByType.cement;
  const [uomWarning, setUomWarning] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<MaterialCreateInput>({
    defaultValues: material
      ? {
          code: material.code,
          name: material.name,
          externalId: material.externalId ?? "",
          materialType: material.materialType,
          subType: material.subType,
          batchUom: material.batchUom,
          inventoryUom: material.inventoryUom,
          dosageUom: material.dosageUom,
          purchaseUom: material.purchaseUom,
          status: material.status,
          sortOrder: material.sortOrder,
        }
      : {
          code: "",
          name: "",
          externalId: "",
          materialType: "cement",
          subType: null,
          batchUom: defaults.batchUom,
          inventoryUom: defaults.inventoryUom,
          dosageUom: defaults.dosageUom,
          purchaseUom: defaults.purchaseUom,
          status: "active",
          sortOrder: 0,
        },
  });

  const watchedType = useWatch({ control, name: "materialType" }) as MaterialType;
  const currentSubTypes = subTypeOptions[watchedType] ?? [];

  /** When type changes on create, auto-fill UOM defaults */
  function handleTypeChange(newType: string) {
    const typeDefaults = uomDefaultsByType[newType];
    if (typeDefaults && !isEdit) {
      setValue("batchUom", typeDefaults.batchUom);
      setValue("inventoryUom", typeDefaults.inventoryUom);
      setValue("dosageUom", typeDefaults.dosageUom);
      setValue("purchaseUom", typeDefaults.purchaseUom);
      setValue("subType", null);
      setUomWarning(null);
    }
  }

  /** Check if batch/inventory UOMs can be auto-converted */
  function checkUomCompatibility() {
    const batchUom = getValues("batchUom");
    const inventoryUom = getValues("inventoryUom");
    if (batchUom && inventoryUom && batchUom !== inventoryUom) {
      const factor = getUomConversionFactor(batchUom, inventoryUom);
      if (factor == null) {
        setUomWarning(`No auto-conversion between ${batchUom} and ${inventoryUom}. The conversion factor will be empty.`);
      } else {
        setUomWarning(null);
      }
    } else {
      setUomWarning(null);
    }
  }

  function handleFormSubmit(values: MaterialCreateInput) {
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
              <Input
                id="code"
                placeholder="CEM-I/II"
                {...register("code", { required: "Code is required" })}
              />
              {errors.code && <p className="text-xs text-destructive">{errors.code.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="externalId">External ID</Label>
              <Input
                id="externalId"
                placeholder="For external system reference"
                {...register("externalId")}
              />
              {errors.externalId && <p className="text-xs text-destructive">{errors.externalId.message}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              placeholder="Type I/II Portland Cement"
              {...register("name", { required: "Name is required" })}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>
        </div>

        {/* Classification */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Classification</p>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Material Type</Label>
              <Controller
                control={control}
                name="materialType"
                rules={{ required: "Material type is required" }}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      handleTypeChange(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {materialTypeOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.materialType && <p className="text-xs text-destructive">{errors.materialType.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Sub-Type</Label>
              <Controller
                control={control}
                name="subType"
                render={({ field }) => (
                  <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || null)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select sub-type" />
                    </SelectTrigger>
                    <SelectContent>
                      {currentSubTypes.map((st) => (
                        <SelectItem key={st} value={st}>
                          {st}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-xs text-muted-foreground">Optional — classifies within type</p>
            </div>
          </div>
        </div>

        {/* Units of Measure */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Units of Measure</p>
          <p className="text-xs text-muted-foreground">Auto-filled based on type. Adjust if your operation differs.</p>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Batch UOM</Label>
              <Controller
                control={control}
                name="batchUom"
                rules={{ required: "Batch UOM is required" }}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      // defer so getValues sees updated value
                      setTimeout(checkUomCompatibility, 0);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {batchUomOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-xs text-muted-foreground">What the scale measures</p>
            </div>

            <div className="space-y-2">
              <Label>Inventory UOM</Label>
              <Controller
                control={control}
                name="inventoryUom"
                rules={{ required: "Inventory UOM is required" }}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      setTimeout(checkUomCompatibility, 0);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {inventoryUomOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-xs text-muted-foreground">What&apos;s tracked in storage</p>
            </div>
          </div>

          {uomWarning && (
            <p className="text-xs text-warning">{uomWarning}</p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Dosage UOM</Label>
              <Controller
                control={control}
                name="dosageUom"
                rules={{ required: "Dosage UOM is required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {dosageUomOptions.map((opt) => (
                        <SelectItem key={`${opt.value}-${opt.label}`} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-xs text-muted-foreground">Recipe specification unit</p>
            </div>

            <div className="space-y-2">
              <Label>Purchase UOM</Label>
              <Controller
                control={control}
                name="purchaseUom"
                rules={{ required: "Purchase UOM is required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {purchaseUomOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-xs text-muted-foreground">How it&apos;s purchased from suppliers</p>
            </div>
          </div>

        </div>

        {/* Status */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sortOrder">Sort Order</Label>
              <Input
                id="sortOrder"
                type="number"
                min="0"
                {...register("sortOrder", { valueAsNumber: true, min: { value: 0, message: "Must be 0 or greater" } })}
              />
              {errors.sortOrder && <p className="text-xs text-destructive">{errors.sortOrder.message}</p>}
            </div>
          </div>
        </div>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : material ? "Save Changes" : "Add Material"}
        </Button>
      </SheetFooter>
    </form>
  );
}
