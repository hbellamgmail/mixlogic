import type { MixConfigViewModel, MixCreateInput } from "@dcop/types";
import { Controller, useForm, useWatch } from "react-hook-form";
import { emptyToNull } from "@/lib/form-utils";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SheetFooter } from "@/components/ui/sheet";

/* ------------------------------------------------------------------ */
/*  Options                                                            */
/* ------------------------------------------------------------------ */

const businessLineOptions = [
  { value: "ready_mix", label: "Ready Mix" },
  { value: "asphalt", label: "Asphalt" },
];

const specTypeOptions = [
  { value: "performance", label: "Performance" },
  { value: "dot", label: "DOT" },
  { value: "proprietary", label: "Proprietary" },
];

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "discontinued", label: "Discontinued" },
];

const uomOptions = [
  { value: "yd", label: "yd³" },
  { value: "ton", label: "ton" },
];

/* ------------------------------------------------------------------ */
/*  Default specs                                                      */
/* ------------------------------------------------------------------ */

const defaultConcreteSpecs = {
  psiRating: 4000,
  slumpIn: 4,
  maxAggSizeIn: 0.75,
  airEntrained: false,
  cementType: null as string | null,
  maxDrumTimeMin: 90,
};

const defaultAsphaltSpecs = {
  binderGrade: "",
  binderContentPct: 5,
  targetAirVoidPct: 4,
  vmaPct: 14,
  aggGradation: "",
  minPlacementTempF: 275,
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

interface MixFormProps {
  mix?: MixConfigViewModel;
  onSubmit: (values: MixCreateInput) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

export function MixForm({ mix, onSubmit, onCancel, isSubmitting }: MixFormProps) {
  const isConcrete = mix ? mix.businessLine === "ready_mix" : true;
  const existingSpecs = mix?.specs;
  const concreteSpecs = existingSpecs && "psiRating" in existingSpecs ? existingSpecs : defaultConcreteSpecs;
  const asphaltSpecs = existingSpecs && "binderGrade" in existingSpecs ? existingSpecs : defaultAsphaltSpecs;

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<MixCreateInput>({
    defaultValues: mix
      ? {
          code: mix.code,
          name: mix.name,
          externalId: mix.externalId ?? "",
          businessLine: mix.businessLine as "ready_mix" | "asphalt",
          status: mix.status,
          specType: mix.specType,
          specs: mix.specs,
          dotSpec: mix.dotSpec ?? "",
          category: mix.category ?? "",
          tags: mix.tags,
          specialInstructions: mix.specialInstructions ?? "",
          listPricePerUnit: mix.listPricePerUnit,
          unitOfMeasure: mix.unitOfMeasure,
          sortOrder: mix.sortOrder,
        }
      : {
          code: "",
          name: "",
          externalId: "",
          businessLine: "ready_mix",
          status: "active",
          specType: "performance",
          specs: defaultConcreteSpecs,
          dotSpec: "",
          category: "",
          tags: [],
          specialInstructions: "",
          listPricePerUnit: null,
          unitOfMeasure: "yd",
          sortOrder: 0,
        },
  });

  const watchedBusinessLine = useWatch({ control, name: "businessLine" });
  const watchedTags = useWatch({ control, name: "tags" }) ?? [];

  const isReadyMix = watchedBusinessLine === "ready_mix";

  function handleBusinessLineChange(value: string) {
    setValue("businessLine", value as "ready_mix" | "asphalt");
    if (value === "ready_mix") {
      setValue("specs", concreteSpecs);
      setValue("unitOfMeasure", "yd");
    } else {
      setValue("specs", asphaltSpecs);
      setValue("unitOfMeasure", "ton");
    }
  }

  function addTag(tag: string) {
    const trimmed = tag.trim();
    if (!trimmed || watchedTags.includes(trimmed)) return;
    setValue("tags", [...watchedTags, trimmed]);
  }

  function removeTag(tag: string) {
    setValue("tags", watchedTags.filter((t) => t !== tag));
  }

  function handleTagKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const input = e.currentTarget;
      addTag(input.value);
      input.value = "";
    }
  }

  function handleFormSubmit(values: MixCreateInput) {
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
              <Input id="code" placeholder="4K-AIR-01" {...register("code", { required: "Code is required" })} />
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
            <Input id="name" placeholder="4000 PSI 3/4&quot; Air-Entrained" {...register("name", { required: "Name is required" })} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Business Line</Label>
              <Controller
                control={control}
                name="businessLine"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={handleBusinessLineChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {businessLineOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label>Spec Type</Label>
              <Controller
                control={control}
                name="specType"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {specTypeOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </div>

        {/* Specs — Concrete */}
        {isReadyMix && (
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Concrete Specs</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="psiRating">PSI Rating</Label>
                <Input
                  id="psiRating"
                  type="number"
                  min={1000}
                  max={20000}
                  {...register("specs.psiRating", { valueAsNumber: true, required: "PSI is required", min: { value: 1000, message: "Min 1000" }, max: { value: 20000, message: "Max 20000" } })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="slumpIn">Slump (in)</Label>
                <Input
                  id="slumpIn"
                  type="number"
                  step="0.5"
                  min={0}
                  max={12}
                  {...register("specs.slumpIn", { valueAsNumber: true, required: "Slump is required" })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="maxAggSizeIn">Max Agg Size (in)</Label>
                <Input
                  id="maxAggSizeIn"
                  type="number"
                  step="0.25"
                  min={0}
                  {...register("specs.maxAggSizeIn", { valueAsNumber: true, required: "Agg size is required" })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxDrumTimeMin">Max Drum Time (min)</Label>
                <Input
                  id="maxDrumTimeMin"
                  type="number"
                  min={0}
                  max={300}
                  {...register("specs.maxDrumTimeMin", { valueAsNumber: true, required: "Drum time is required" })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3">
                <Controller
                  control={control}
                  name="specs.airEntrained"
                  render={({ field }) => (
                    <Switch checked={field.value as boolean} onCheckedChange={field.onChange} />
                  )}
                />
                <Label>Air Entrained</Label>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cementType">Cement Type</Label>
                <Input
                  id="cementType"
                  placeholder="Type I/II"
                  {...register("specs.cementType")}
                />
              </div>
            </div>
          </div>
        )}

        {/* Specs — Asphalt */}
        {!isReadyMix && (
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Asphalt Specs</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="binderGrade">Binder Grade</Label>
                <Input
                  id="binderGrade"
                  placeholder="PG 64-22"
                  {...register("specs.binderGrade", { required: "Binder grade is required" })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="binderContentPct">Binder Content (%)</Label>
                <Input
                  id="binderContentPct"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  {...register("specs.binderContentPct", { valueAsNumber: true, required: "Binder content is required" })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="targetAirVoidPct">Target Air Void (%)</Label>
                <Input
                  id="targetAirVoidPct"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  {...register("specs.targetAirVoidPct", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vmaPct">VMA (%)</Label>
                <Input
                  id="vmaPct"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  {...register("specs.vmaPct", { valueAsNumber: true })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="aggGradation">Aggregate Gradation</Label>
                <Input
                  id="aggGradation"
                  placeholder="12.5mm Superpave"
                  {...register("specs.aggGradation", { required: "Gradation is required" })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="minPlacementTempF">Min Placement Temp (°F)</Label>
                <Input
                  id="minPlacementTempF"
                  type="number"
                  min={0}
                  max={500}
                  {...register("specs.minPlacementTempF", { valueAsNumber: true })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Classification & Pricing */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Classification & Pricing</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Input id="category" placeholder="Structural, Paving..." {...register("category")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dotSpec">DOT Spec</Label>
              <Input id="dotSpec" placeholder="ODOT Class C" {...register("dotSpec")} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="listPricePerUnit">List Price ($)</Label>
              <Input
                id="listPricePerUnit"
                type="number"
                step="0.01"
                min="0"
                placeholder="165.00"
                {...register("listPricePerUnit", {
                  setValueAs: (v: string) => (v === "" || v == null ? null : parseFloat(v)),
                })}
              />
            </div>
            <div className="space-y-2">
              <Label>Unit of Measure</Label>
              <Controller
                control={control}
                name="unitOfMeasure"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {uomOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
          {/* Tags */}
          <div className="space-y-2">
            <Label>Tags</Label>
            {watchedTags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {watchedTags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1 pr-1">
                    {tag}
                    <button type="button" className="ml-1 rounded-sm hover:bg-muted" onClick={() => removeTag(tag)}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            <Input
              placeholder="Type a tag and press Enter"
              onKeyDown={handleTagKeyDown}
            />
          </div>
          {/* Special Instructions */}
          <div className="space-y-2">
            <Label htmlFor="specialInstructions">Special Instructions</Label>
            <textarea
              id="specialInstructions"
              className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              placeholder="Mixing notes, placement guidelines..."
              maxLength={2000}
              {...register("specialInstructions")}
            />
          </div>
        </div>

        {/* Settings */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Settings</p>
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
        </div>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : mix ? "Save Changes" : "Add Mix Design"}
        </Button>
      </SheetFooter>
    </form>
  );
}
