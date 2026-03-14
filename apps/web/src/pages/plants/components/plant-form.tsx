import type { PlantConfigViewModel, PlantCreateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DialogFooter } from "@/components/ui/dialog";

const statusOptions = [
  { value: "online", label: "Online" },
  { value: "offline", label: "Offline" },
  { value: "maintenance", label: "Maintenance" },
];

interface PlantFormProps {
  /** Pass an existing plant to pre-fill the form (edit mode). Omit for add mode. */
  plant?: PlantConfigViewModel;
  onSubmit: (values: PlantCreateInput) => void;
  onCancel: () => void;
}

export function PlantForm({ plant, onSubmit, onCancel }: PlantFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PlantCreateInput>({
    defaultValues: {
      name: plant?.name ?? "",
      externalId: plant?.externalId ?? "",
      status: plant?.status ?? "online",
      lat: plant?.lat ?? 0,
      lng: plant?.lng ?? 0,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="plant-name">Plant Name</Label>
        <Input id="plant-name" placeholder="e.g. North Yard" {...register("name", { required: "Name is required" })} />
        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="plant-externalId">External ID</Label>
        <Input id="plant-externalId" placeholder="e.g. NY-001" {...register("externalId", { required: "External ID is required" })} />
        {errors.externalId && <p className="text-sm text-destructive">{errors.externalId.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="plant-status">Status</Label>
        <Controller
          name="status"
          control={control}
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="plant-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="plant-lat">Latitude</Label>
          <Input
            id="plant-lat"
            type="number"
            step="any"
            {...register("lat", { required: "Latitude is required", valueAsNumber: true })}
          />
          {errors.lat && <p className="text-sm text-destructive">{errors.lat.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="plant-lng">Longitude</Label>
          <Input
            id="plant-lng"
            type="number"
            step="any"
            {...register("lng", { required: "Longitude is required", valueAsNumber: true })}
          />
          {errors.lng && <p className="text-sm text-destructive">{errors.lng.message}</p>}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit">{plant ? "Save Changes" : "Add Plant"}</Button>
      </DialogFooter>
    </form>
  );
}
