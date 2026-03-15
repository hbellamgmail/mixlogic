import type { PlantConfigViewModel } from "@dcop/types";
import { useCallback, useMemo, useState } from "react";
import type { MarkerEvent } from "react-map-gl/maplibre";
import Map, { Marker, Popup, NavigationControl } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";

import { STATUS_COLORS } from "../constants";
import { PlantPopupCard } from "./plant-popup-card";

/**
 * Free OpenStreetMap-based tile style.
 * No API key or account required.
 * See https://wiki.openstreetmap.org/wiki/Raster_tile_servers
 */
const MAP_STYLE = {
  version: 8 as const,
  sources: {
    osm: {
      type: "raster" as const,
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
  },
  layers: [
    {
      id: "osm-tiles",
      type: "raster" as const,
      source: "osm",
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

interface PlantMapViewProps {
  plants: PlantConfigViewModel[];
  onEditPlant?: (plant: PlantConfigViewModel) => void;
}

function computeInitialView(plants: PlantConfigViewModel[]) {
  if (plants.length === 0) {
    return { longitude: -98.5, latitude: 39.8, zoom: 4 };
  }
  if (plants.length === 1) {
    return { longitude: plants[0].lng, latitude: plants[0].lat, zoom: 12 };
  }
  const lats = plants.map((p) => p.lat);
  const lngs = plants.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const latSpan = maxLat - minLat;
  const lngSpan = maxLng - minLng;
  const span = Math.max(latSpan, lngSpan);
  // Rough zoom estimate based on coordinate span
  let zoom = 10;
  if (span > 40) zoom = 3;
  else if (span > 20) zoom = 4;
  else if (span > 10) zoom = 5;
  else if (span > 5) zoom = 6;
  else if (span > 2) zoom = 7;
  else if (span > 1) zoom = 8;
  else if (span > 0.5) zoom = 9;
  return { longitude: centerLng, latitude: centerLat, zoom };
}

export function PlantMapView({ plants, onEditPlant }: PlantMapViewProps) {
  const [selectedPlant, setSelectedPlant] = useState<PlantConfigViewModel | null>(null);

  const initialViewState = useMemo(() => computeInitialView(plants), [plants]);

  const handleMarkerClick = useCallback((plant: PlantConfigViewModel) => {
    setSelectedPlant(plant);
  }, []);

  return (
    <div className="overflow-hidden rounded-lg border">
      <Map
        initialViewState={initialViewState}
        style={{ width: "100%", height: "560px" }}
        mapStyle={MAP_STYLE}
      >
        <NavigationControl position="top-right" />

        {plants.map((plant) => (
          <Marker
            key={plant.id}
            longitude={plant.lng}
            latitude={plant.lat}
            anchor="center"
            onClick={(e: MarkerEvent) => {
              e.originalEvent.stopPropagation();
              handleMarkerClick(plant);
            }}
          >
            <button
              type="button"
              className="group relative flex items-center justify-center"
              aria-label={`${plant.name} — ${plant.status}`}
            >
              {/* Outer ring */}
              <span
                className="absolute h-8 w-8 rounded-full opacity-20 group-hover:opacity-30 transition-opacity"
                style={{ backgroundColor: STATUS_COLORS[plant.status] }}
              />
              {/* Inner dot */}
              <span
                className="relative h-4 w-4 rounded-full border-2 border-white shadow-md"
                style={{ backgroundColor: STATUS_COLORS[plant.status] }}
              />
            </button>
          </Marker>
        ))}

        {selectedPlant && (
          <Popup
            longitude={selectedPlant.lng}
            latitude={selectedPlant.lat}
            anchor="bottom"
            onClose={() => setSelectedPlant(null)}
            closeOnClick={false}
            offset={16}
            className="plant-popup"
          >
            <PlantPopupCard
              plant={selectedPlant}
              onEdit={onEditPlant ? () => onEditPlant(selectedPlant) : undefined}
            />
          </Popup>
        )}
      </Map>

      {/* Legend */}
      <div className="flex items-center gap-4 border-t bg-card px-4 py-2">
        {Object.entries(STATUS_COLORS).map(([status, color]) => (
          <div key={status} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="text-xs text-muted-foreground capitalize">{status}</span>
          </div>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">
          {plants.length} plant{plants.length !== 1 ? "s" : ""}
        </span>
      </div>
    </div>
  );
}
