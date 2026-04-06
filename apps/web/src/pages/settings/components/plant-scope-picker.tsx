import type { Plant, PlantAccessMode } from "@dcop/types";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface PlantScopePickerProps {
  plants: Plant[];
  plantAccessMode: PlantAccessMode;
  plantIds: string[];
  onPlantAccessModeChange: (value: PlantAccessMode) => void;
  onPlantIdsChange: (value: string[]) => void;
  disabled?: boolean;
  error?: string;
}

export function PlantScopePicker({
  plants,
  plantAccessMode,
  plantIds,
  onPlantAccessModeChange,
  onPlantIdsChange,
  disabled,
  error,
}: PlantScopePickerProps) {
  function togglePlant(plantId: string, checked: boolean) {
    if (checked) {
      onPlantIdsChange(Array.from(new Set([...plantIds, plantId])));
      return;
    }

    onPlantIdsChange(plantIds.filter((current) => current !== plantId));
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label>Plant Access</Label>
        <Select
          value={plantAccessMode}
          onValueChange={(value) => {
            const nextValue = value as PlantAccessMode;
            onPlantAccessModeChange(nextValue);
            if (nextValue === "all") {
              onPlantIdsChange([]);
            }
          }}
          disabled={disabled}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All plants</SelectItem>
            <SelectItem value="selected">Selected plants only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {plantAccessMode === "all" ? (
        <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          This member will inherit access to every plant in the tenant.
        </div>
      ) : (
        <div className="rounded-lg border bg-card p-4">
          {plants.length === 0 ? (
            <p className="text-sm text-muted-foreground">No plants are available for scoped access yet.</p>
          ) : (
            <div className="space-y-3">
              {plants.map((plant) => (
                <label key={plant.id} className="flex items-start gap-3">
                  <Checkbox
                    checked={plantIds.includes(plant.id)}
                    disabled={disabled}
                    onCheckedChange={(checked) => togglePlant(plant.id, checked === true)}
                  />
                  <div className="space-y-1">
                    <Label className="text-sm font-medium">{plant.name}</Label>
                    {plant.externalId && (
                      <p className="text-xs text-muted-foreground">External ID: {plant.externalId}</p>
                    )}
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
