import type { Plant, PlantMaterialConfigViewModel } from "@dcop/types";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";

interface PlantMaterialFormValues {
  plantId: string;
  costPerUnit: number;
  supplier: string;
  source: string;
  storageLocation: string;
  capacity: string;
  currentLevel: string;
  reorderPoint: string;
  specificGravity: string;
  absorptionPct: string;
  currentMoisturePct: string;
}

interface PlantMaterialFormProps {
  /** Pass existing assignment for edit mode. Omit for create. */
  assignment?: PlantMaterialConfigViewModel;
  /** Material ID (required for create). */
  materialId: string;
  /** Unit of measure for cost label. */
  unitOfMeasure: string;
  /** Whether material is aggregate type (shows specific gravity / absorption). */
  isAggregate: boolean;
  /** Available plants to assign to (only shown for create). */
  availablePlants: Plant[];
  onSubmit: (values: Record<string, unknown>) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

export function PlantMaterialForm({
  assignment,
  materialId,
  unitOfMeasure,
  isAggregate,
  availablePlants,
  onSubmit,
  onCancel,
  isSubmitting,
}: PlantMaterialFormProps) {
  const isEdit = !!assignment;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PlantMaterialFormValues>({
    defaultValues: assignment
      ? {
          plantId: assignment.plantId,
          costPerUnit: assignment.costPerUnit,
          supplier: assignment.supplier ?? "",
          source: assignment.source ?? "",
          storageLocation: assignment.storageLocation ?? "",
          capacity: assignment.capacity?.toString() ?? "",
          currentLevel: assignment.currentLevel?.toString() ?? "",
          reorderPoint: assignment.reorderPoint?.toString() ?? "",
          specificGravity: assignment.specificGravity?.toString() ?? "",
          absorptionPct: assignment.absorptionPct?.toString() ?? "",
          currentMoisturePct: assignment.currentMoisturePct?.toString() ?? "",
        }
      : {
          plantId: "",
          costPerUnit: 0,
          supplier: "",
          source: "",
          storageLocation: "",
          capacity: "",
          currentLevel: "",
          reorderPoint: "",
          specificGravity: "",
          absorptionPct: "",
          currentMoisturePct: "",
        },
  });

  function handleFormSubmit(values: PlantMaterialFormValues) {
    const numOrNull = (v: string) => {
      const n = parseFloat(v);
      return Number.isNaN(n) ? null : n;
    };
    const strOrNull = (v: string) => (v.trim() ? v.trim() : null);

    if (isEdit) {
      onSubmit({
        costPerUnit: values.costPerUnit,
        supplier: strOrNull(values.supplier),
        source: strOrNull(values.source),
        storageLocation: strOrNull(values.storageLocation),
        capacity: numOrNull(values.capacity),
        currentLevel: numOrNull(values.currentLevel),
        reorderPoint: numOrNull(values.reorderPoint),
        specificGravity: numOrNull(values.specificGravity),
        absorptionPct: numOrNull(values.absorptionPct),
        currentMoisturePct: numOrNull(values.currentMoisturePct),
      });
    } else {
      onSubmit({
        plantId: values.plantId,
        materialId,
        costPerUnit: values.costPerUnit,
        supplier: strOrNull(values.supplier),
        source: strOrNull(values.source),
        storageLocation: strOrNull(values.storageLocation),
        capacity: numOrNull(values.capacity),
        currentLevel: numOrNull(values.currentLevel),
        reorderPoint: numOrNull(values.reorderPoint),
        specificGravity: numOrNull(values.specificGravity),
        absorptionPct: numOrNull(values.absorptionPct),
        currentMoisturePct: numOrNull(values.currentMoisturePct),
      });
    }
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-4">
        {/* Plant selection (create only) */}
        {!isEdit && (
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Plant</p>
            <div className="space-y-2">
              <Label>Assign to Plant</Label>
              <Controller
                control={control}
                name="plantId"
                rules={{ required: "Please select a plant" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a plant" />
                    </SelectTrigger>
                    <SelectContent>
                      {availablePlants.map((plant) => (
                        <SelectItem key={plant.id} value={plant.id}>
                          {plant.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.plantId && <p className="text-xs text-destructive">{errors.plantId.message}</p>}
              {availablePlants.length === 0 && (
                <p className="text-xs text-muted-foreground">All plants already have this material assigned.</p>
              )}
            </div>
          </div>
        )}

        {/* Supplier & Source */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Supply</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="supplier">Supplier</Label>
              <Input id="supplier" placeholder="Lehigh Hanson" {...register("supplier")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="source">Source / Quarry</Label>
              <Input id="source" placeholder="Mill Y, Quarry X" {...register("source")} />
            </div>
          </div>
        </div>

        {/* Cost */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cost</p>
          <div className="space-y-2">
            <Label htmlFor="costPerUnit">Cost per {unitOfMeasure || "unit"}</Label>
            <Input
              id="costPerUnit"
              type="number"
              step="0.0001"
              placeholder="0.0650"
              {...register("costPerUnit", { valueAsNumber: true, required: "Cost is required", min: 0 })}
            />
            {errors.costPerUnit && <p className="text-xs text-destructive">{errors.costPerUnit.message}</p>}
          </div>
        </div>

        {/* Storage & Inventory */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Storage & Inventory</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="storageLocation">Storage Location</Label>
              <Input id="storageLocation" placeholder="Silo 1, Bin 3" {...register("storageLocation")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="capacity">Capacity</Label>
              <Input id="capacity" type="number" step="0.01" placeholder="200" {...register("capacity")} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="currentLevel">Current Level</Label>
              <Input id="currentLevel" type="number" step="0.01" placeholder="170" {...register("currentLevel")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reorderPoint">Reorder Point</Label>
              <Input id="reorderPoint" type="number" step="0.01" placeholder="50" {...register("reorderPoint")} />
            </div>
          </div>
        </div>

        {/* Aggregate properties (conditional) */}
        {isAggregate && (
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Aggregate Properties</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="specificGravity">Specific Gravity</Label>
                <Input id="specificGravity" type="number" step="0.0001" placeholder="2.6500" {...register("specificGravity")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="absorptionPct">Absorption %</Label>
                <Input id="absorptionPct" type="number" step="0.001" placeholder="1.200" {...register("absorptionPct")} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="currentMoisturePct">Current Moisture %</Label>
                <Input id="currentMoisturePct" type="number" step="0.001" placeholder="4.500" {...register("currentMoisturePct")} />
                <p className="text-xs text-muted-foreground">Measured moisture for batch corrections</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting || (!isEdit && availablePlants.length === 0)}>
          {isSubmitting ? "Saving..." : isEdit ? "Save Changes" : "Assign to Plant"}
        </Button>
      </SheetFooter>
    </form>
  );
}
