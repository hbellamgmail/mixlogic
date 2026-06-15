import type { PlantConfigViewModel } from "@dcop/types";
import { Clock, Factory, Layers, Phone } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { statusBadgeVariant } from "../constants";
import { capitalize } from "@/lib/format";

interface PlantPopupCardProps {
  plant: PlantConfigViewModel;
  onEdit?: () => void;
}

export function PlantPopupCard({ plant, onEdit }: PlantPopupCardProps) {
  return (
    <div className="w-64 space-y-2 text-sm">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground">{plant.name}</p>
          <p className="text-xs text-muted-foreground">{plant.externalId}</p>
        </div>
        <Badge variant={statusBadgeVariant[plant.status]} className="shrink-0">
          {capitalize(plant.status)}
        </Badge>
      </div>

      {/* Details */}
      <div className="space-y-1.5 text-muted-foreground">
        {plant.addressLabel && (
          <p className="text-xs">{plant.addressLabel}</p>
        )}

        {plant.operatingHoursLabel && (
          <div className="flex items-center gap-1.5">
            <Clock className="h-3 w-3 shrink-0" />
            <span className="text-xs">{plant.operatingHoursLabel}</span>
          </div>
        )}

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Layers className="h-3 w-3 shrink-0" />
            <span className="text-xs">{plant.batchLaneCount} lane{plant.batchLaneCount !== 1 ? "s" : ""}</span>
          </div>
          {plant.maxDailyCapacityYd && (
            <div className="flex items-center gap-1.5">
              <Factory className="h-3 w-3 shrink-0" />
              <span className="text-xs">{plant.maxDailyCapacityYd.toLocaleString()} yd/day</span>
            </div>
          )}
        </div>

        {plant.phone && (
          <div className="flex items-center gap-1.5">
            <Phone className="h-3 w-3 shrink-0" />
            <span className="text-xs">{plant.phone}</span>
          </div>
        )}

        {/* Batch panel connectivity dot */}
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              plant.batchPanelEnabled && plant.batchPanelIp
                ? "bg-emerald-500"
                : "bg-zinc-300 dark:bg-zinc-600"
            }`}
          />
          <span className="text-xs">
            {plant.batchPanelEnabled && plant.batchPanelIp
              ? "Batch panel connected"
              : "Batch panel offline"}
          </span>
        </div>
      </div>

      {/* Actions */}
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground hover:bg-accent transition-colors"
        >
          Edit Plant
        </button>
      )}
    </div>
  );
}
