import type { Plant, PlantMixConfigViewModel, PlantMixCreateInput, PlantMixUpdateInput } from "@dcop/types";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SheetFooter } from "@/components/ui/sheet";

interface PlantMixFormProps {
  plantMix?: PlantMixConfigViewModel;
  mixId: string;
  mixCode?: string;
  unitOfMeasure: string;
  availablePlants: Plant[];
  onSubmit: (values: PlantMixCreateInput | PlantMixUpdateInput) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

export function PlantMixForm({
  plantMix,
  mixId,
  mixCode,
  unitOfMeasure,
  availablePlants,
  onSubmit,
  onCancel,
  isSubmitting,
}: PlantMixFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PlantMixCreateInput>({
    defaultValues: plantMix
      ? {
          plantId: plantMix.plantId,
          mixId,
          plantMixCode: plantMix.plantMixCode,
          materialCostPerUnit: plantMix.materialCostPerUnit,
          plantPricePerUnit: plantMix.plantPricePerUnit,
          available: plantMix.available,
          seasonal: plantMix.seasonal,
          seasonStart: plantMix.seasonStart,
          seasonEnd: plantMix.seasonEnd,
          dotApproved: plantMix.dotApproved,
          dotJmfNumber: plantMix.dotJmfNumber,
          dotApprovalExpiry: plantMix.dotApprovalExpiry,
        }
      : {
          plantId: "",
          mixId,
          plantMixCode: mixCode ?? "",
          materialCostPerUnit: null,
          plantPricePerUnit: null,
          available: true,
          seasonal: false,
          seasonStart: null,
          seasonEnd: null,
          dotApproved: false,
          dotJmfNumber: null,
          dotApprovalExpiry: null,
        },
  });

  const watchedSeasonal = useWatch({ control, name: "seasonal" });
  const watchedDotApproved = useWatch({ control, name: "dotApproved" });

  function handleFormSubmit(values: PlantMixCreateInput) {
    if (!plantMix) {
      onSubmit(values);
      return;
    }

    const { plantId: _plantId, mixId: _mixId, ...updateValues } = values;
    onSubmit(updateValues);
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-4">
        {/* Assignment */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assignment</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Plant</Label>
              {plantMix ? (
                <Input value={plantMix.plantName} disabled />
              ) : (
                <Controller
                  control={control}
                  name="plantId"
                  rules={{ required: "Plant is required" }}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger><SelectValue placeholder="Select plant..." /></SelectTrigger>
                      <SelectContent>
                        {availablePlants.map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              )}
              {errors.plantId && <p className="text-xs text-destructive">{errors.plantId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="plantMixCode">Plant Mix Code</Label>
              <Input
                id="plantMixCode"
                placeholder="4K-AIR-01"
                {...register("plantMixCode", { required: "Plant mix code is required" })}
              />
              {errors.plantMixCode && <p className="text-xs text-destructive">{errors.plantMixCode.message}</p>}
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pricing</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="plantPricePerUnit">Plant Price ($/{unitOfMeasure})</Label>
              <Input
                id="plantPricePerUnit"
                type="number"
                step="0.01"
                min="0"
                placeholder="165.00"
                {...register("plantPricePerUnit", {
                  setValueAs: (v: string) => (v === "" || v == null ? null : parseFloat(v)),
                })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="materialCostPerUnit">Material Cost ($/{unitOfMeasure})</Label>
              <Input
                id="materialCostPerUnit"
                type="number"
                step="0.01"
                min="0"
                placeholder="85.50"
                {...register("materialCostPerUnit", {
                  setValueAs: (v: string) => (v === "" || v == null ? null : parseFloat(v)),
                })}
              />
              <p className="text-xs text-muted-foreground">Auto-computed from recipe when available</p>
            </div>
          </div>
        </div>

        {/* Availability */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Availability</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="available"
                render={({ field }) => (
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                )}
              />
              <Label>Available</Label>
            </div>
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="seasonal"
                render={({ field }) => (
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                )}
              />
              <Label>Seasonal</Label>
            </div>
          </div>
          {watchedSeasonal && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="seasonStart">Season Start (MM-DD)</Label>
                <Input
                  id="seasonStart"
                  placeholder="03-15"
                  {...register("seasonStart", {
                    pattern: { value: /^\d{2}-\d{2}$/, message: "Format: MM-DD" },
                  })}
                />
                {errors.seasonStart && <p className="text-xs text-destructive">{errors.seasonStart.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="seasonEnd">Season End (MM-DD)</Label>
                <Input
                  id="seasonEnd"
                  placeholder="11-30"
                  {...register("seasonEnd", {
                    pattern: { value: /^\d{2}-\d{2}$/, message: "Format: MM-DD" },
                  })}
                />
                {errors.seasonEnd && <p className="text-xs text-destructive">{errors.seasonEnd.message}</p>}
              </div>
            </div>
          )}
        </div>

        {/* DOT Compliance */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">DOT Compliance</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="dotApproved"
                render={({ field }) => (
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                )}
              />
              <Label>DOT Approved</Label>
            </div>
            {watchedDotApproved && (
              <div className="space-y-2">
                <Label htmlFor="dotJmfNumber">JMF Number</Label>
                <Input
                  id="dotJmfNumber"
                  placeholder="JMF-2024-0142"
                  {...register("dotJmfNumber")}
                />
              </div>
            )}
          </div>
          {watchedDotApproved && (
            <div className="space-y-2">
              <Label htmlFor="dotApprovalExpiry">Approval Expiry</Label>
              <Input
                id="dotApprovalExpiry"
                type="date"
                {...register("dotApprovalExpiry", { valueAsDate: true })}
              />
            </div>
          )}
        </div>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : plantMix ? "Save Changes" : "Assign to Plant"}
        </Button>
      </SheetFooter>
    </form>
  );
}
