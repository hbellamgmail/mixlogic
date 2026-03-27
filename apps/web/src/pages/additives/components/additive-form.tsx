import type { AdditiveConfigViewModel, AdditiveCreateInput, Material, Mix } from "@dcop/types";
import { useEffect } from "react";
import { emptyToNull } from "@/lib/form-utils";
import { Controller, useForm, useWatch } from "react-hook-form";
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

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const uomOptions = [
  { value: "fl_oz", label: "fl oz" },
  { value: "gal", label: "gal" },
  { value: "lbs", label: "lbs" },
  { value: "oz", label: "oz" },
  { value: "tons", label: "tons" },
  { value: "bags", label: "bags" },
  { value: "lbs/yd", label: "lbs/yd" },
  { value: "fl_oz/cwt", label: "fl oz/cwt" },
  { value: "gal/yd", label: "gal/yd" },
];

const NONE_VALUE = "__none__";

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

interface AdditiveFormProps {
  additive?: AdditiveConfigViewModel;
  materials: Material[];
  mixes: Mix[];
  onSubmit: (values: AdditiveCreateInput) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

export function AdditiveForm({ additive, materials, mixes, onSubmit, onCancel, isSubmitting }: AdditiveFormProps) {
  const admixtureMaterials = materials.filter((m) => m.materialType === "admixture");
  const allMaterials = materials;

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<AdditiveCreateInput>({
    defaultValues: additive
      ? {
          code: additive.code,
          name: additive.name,
          externalId: additive.externalId ?? "",
          status: additive.status,
          defaultMaterialId: additive.defaultMaterialId,
          defaultDosage: additive.defaultDosage,
          unitOfMeasure: additive.unitOfMeasure,
          pricePerUnit: additive.pricePerUnit,
          compatibleMixIds: additive.compatibleMixIds,
          affectsDrumTime: additive.affectsDrumTime,
          drumTimeAdjustMin: additive.drumTimeAdjustMin,
          sortOrder: additive.sortOrder,
        }
      : {
          code: "",
          name: "",
          externalId: "",
          status: "active",
          defaultMaterialId: null,
          defaultDosage: null,
          unitOfMeasure: "fl_oz",
          pricePerUnit: 0,
          compatibleMixIds: null,
          affectsDrumTime: false,
          drumTimeAdjustMin: null,
          sortOrder: 0,
        },
  });

  const watchedAffectsDrumTime = useWatch({ control, name: "affectsDrumTime" });

  // Clear drum time adjustment when toggle is turned off
  useEffect(() => {
    if (!watchedAffectsDrumTime) {
      setValue("drumTimeAdjustMin", null);
    }
  }, [watchedAffectsDrumTime, setValue]);

  const watchedCompatibleMixIds = useWatch({ control, name: "compatibleMixIds" }) ?? [];

  const mixMap = new Map(mixes.map((m) => [m.id, m]));
  const availableMixes = mixes.filter((m) => !watchedCompatibleMixIds.includes(m.id));

  function addMix(mixId: string) {
    const current = getValues("compatibleMixIds") ?? [];
    setValue("compatibleMixIds", [...current, mixId]);
  }

  function removeMix(mixId: string) {
    const current = getValues("compatibleMixIds") ?? [];
    const next = current.filter((id) => id !== mixId);
    setValue("compatibleMixIds", next.length > 0 ? next : null);
  }

  // Show admixtures first, then all others for the material selector
  const materialOptions = admixtureMaterials.length > 0
    ? [
        ...admixtureMaterials.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` })),
        ...allMaterials
          .filter((m) => m.materialType !== "admixture")
          .map((m) => ({ value: m.id, label: `${m.code} — ${m.name} (${m.materialType})` })),
      ]
    : allMaterials.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` }));

  function handleFormSubmit(values: AdditiveCreateInput) {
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
              <Input id="code" placeholder="ACC-01" {...register("code", { required: "Code is required" })} />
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
            <Input id="name" placeholder="Calcium Chloride Accelerator" {...register("name", { required: "Name is required" })} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>
        </div>

        {/* Dosage & Pricing */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Dosage & Pricing</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Unit of Measure</Label>
              <Controller
                control={control}
                name="unitOfMeasure"
                rules={{ required: "UOM is required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue placeholder="Select UOM" /></SelectTrigger>
                    <SelectContent>
                      {uomOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.unitOfMeasure && <p className="text-xs text-destructive">{errors.unitOfMeasure.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="defaultDosage">Default Dosage</Label>
              <Input id="defaultDosage" placeholder="3–5 fl_oz/cwt" {...register("defaultDosage")} />
              <p className="text-xs text-muted-foreground">Typical dosage range (informational)</p>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pricePerUnit">Price Per Unit ($)</Label>
            <Input
              id="pricePerUnit"
              type="number"
              step="0.01"
              min="0"
              {...register("pricePerUnit", { valueAsNumber: true, required: "Price is required", min: { value: 0, message: "Must be 0 or greater" } })}
            />
            {errors.pricePerUnit && <p className="text-xs text-destructive">{errors.pricePerUnit.message}</p>}
          </div>
        </div>

        {/* Material Link */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Material Link</p>
          <div className="space-y-2">
            <Label>Default Material</Label>
            <Controller
              control={control}
              name="defaultMaterialId"
              render={({ field }) => (
                <Select
                  value={field.value ?? NONE_VALUE}
                  onValueChange={(v) => field.onChange(v === NONE_VALUE ? null : v)}
                >
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>None</SelectItem>
                    {materialOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <p className="text-xs text-muted-foreground">Links this additive to a raw material for inventory tracking</p>
          </div>
        </div>

        {/* Compatible Mixes */}
        {mixes.length > 0 && (
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Compatible Mixes</p>
            {watchedCompatibleMixIds.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {watchedCompatibleMixIds.map((mixId) => {
                  const mix = mixMap.get(mixId);
                  return (
                    <Badge key={mixId} variant="secondary" className="gap-1 pr-1">
                      {mix ? `${mix.code} — ${mix.name}` : mixId}
                      <button type="button" className="ml-1 rounded-sm hover:bg-muted" onClick={() => removeMix(mixId)}>
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  );
                })}
              </div>
            )}
            {availableMixes.length > 0 && (
              <Select onValueChange={(v) => addMix(v)} value="">
                <SelectTrigger><SelectValue placeholder="Add compatible mix..." /></SelectTrigger>
                <SelectContent>
                  {availableMixes.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.code} — {m.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <p className="text-xs text-muted-foreground">Leave empty if this additive is compatible with all mixes</p>
          </div>
        )}

        {/* Drum Time Impact */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Drum Time Impact</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="affectsDrumTime"
                render={({ field }) => (
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                )}
              />
              <Label>Affects Drum Time</Label>
            </div>
            {watchedAffectsDrumTime && (
              <div className="space-y-2">
                <Label htmlFor="drumTimeAdjustMin">Adjustment (minutes)</Label>
                <Input
                  id="drumTimeAdjustMin"
                  type="number"
                  placeholder="e.g. 5 or -10"
                  {...register("drumTimeAdjustMin", { valueAsNumber: true })}
                />
                <p className="text-xs text-muted-foreground">Positive adds time, negative reduces</p>
              </div>
            )}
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
          {isSubmitting ? "Saving..." : additive ? "Save Changes" : "Add Additive"}
        </Button>
      </SheetFooter>
    </form>
  );
}
