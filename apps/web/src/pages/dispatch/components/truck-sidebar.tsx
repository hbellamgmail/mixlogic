import type { FleetSidebarTruckViewModel } from "@dcop/types";
import { Clock3, Factory, Gauge, MapPinned, Navigation, Route, Ticket as TicketIcon, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo } from "react";
import Map, { Marker, NavigationControl } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";

import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toneToBadgeVariant } from "@/lib/tone";
import { cn } from "@/lib/utils";

const MARKER_TONE: Record<FleetSidebarTruckViewModel["tone"], string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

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

interface TruckSidebarProps {
  truckId: string | null;
  truck: FleetSidebarTruckViewModel | null;
  onClose: () => void;
}

interface MapPoint {
  lat: number;
  lng: number;
}

function computeZoomForSpan(span: number) {
  if (span > 0.5) return 10;
  if (span > 0.2) return 11;
  if (span > 0.08) return 12;
  if (span > 0.03) return 13;
  return 14;
}

function computeInitialView(points: MapPoint[]) {
  if (points.length === 0) {
    return { longitude: -87.6298, latitude: 41.8781, zoom: 10 };
  }
  if (points.length === 1) {
    return { longitude: points[0].lng, latitude: points[0].lat, zoom: 12.5 };
  }

  const lats = points.map((point) => point.lat);
  const lngs = points.map((point) => point.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const span = Math.max(maxLat - minLat, maxLng - minLng);

  return { longitude: centerLng, latitude: centerLat, zoom: computeZoomForSpan(span) };
}

function computeTruckCenteredView(truckPoint: MapPoint, points: MapPoint[]) {
  if (points.length === 0) {
    return { longitude: truckPoint.lng, latitude: truckPoint.lat, zoom: 12.5 };
  }

  const maxLatDelta = Math.max(...points.map((point) => Math.abs(point.lat - truckPoint.lat)));
  const maxLngDelta = Math.max(...points.map((point) => Math.abs(point.lng - truckPoint.lng)));
  const span = Math.max(maxLatDelta, maxLngDelta) * 2;

  return {
    longitude: truckPoint.lng,
    latitude: truckPoint.lat,
    zoom: computeZoomForSpan(span),
  };
}

function isSamePoint(a: MapPoint, b: MapPoint) {
  return Math.abs(a.lat - b.lat) < 0.0005 && Math.abs(a.lng - b.lng) < 0.0005;
}

function SummaryItem({
  icon,
  label,
  value,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail?: string | null;
}) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2.5">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <p className="mt-2 text-sm font-medium text-foreground">{value}</p>
      {detail ? <p className="mt-1 text-xs text-muted-foreground">{detail}</p> : null}
    </div>
  );
}

function LegendItem({
  marker,
  label,
  value,
}: {
  marker: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 shrink-0">{marker}</span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="truncate text-xs text-foreground">{value}</p>
      </div>
    </div>
  );
}

export function TruckSidebar({ truckId, truck, onClose }: TruckSidebarProps) {
  const truckPoint = truck ? { lat: truck.lat, lng: truck.lng } : null;
  const plantPoint = truck?.plantLat != null && truck.plantLng != null
    ? { lat: truck.plantLat, lng: truck.plantLng }
    : null;
  const destinationPoint = truck?.destinationLat != null && truck.destinationLng != null
    ? { lat: truck.destinationLat, lng: truck.destinationLng }
    : null;

  const showPlantMarker = truckPoint && plantPoint ? !isSamePoint(truckPoint, plantPoint) : !!plantPoint;
  const showDestinationMarker = truckPoint && destinationPoint
    ? !isSamePoint(truckPoint, destinationPoint)
    : !!destinationPoint;

  const initialViewState = useMemo(() => {
    const points: MapPoint[] = [];
    if (showPlantMarker && plantPoint) points.push(plantPoint);
    if (showDestinationMarker && destinationPoint) points.push(destinationPoint);
    if (truckPoint) return computeTruckCenteredView(truckPoint, points);
    return computeInitialView(points);
  }, [destinationPoint, plantPoint, showDestinationMarker, showPlantMarker, truckPoint]);

  return (
    <Sheet open={!!truckId} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{truck ? `Truck ${truck.name}` : "Truck"}</SheetTitle>
          <SheetDescription>Live position, assignment, and truck status.</SheetDescription>
        </SheetHeader>

        {truck ? (
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={toneToBadgeVariant(truck.tone)}>{truck.statusLabel}</Badge>
              {truck.currentTicketCode ? (
                <Badge variant="secondary">{truck.currentTicketCode}</Badge>
              ) : null}
              {truck.dotWarning ? <Badge variant="warning">DOT watch</Badge> : null}
            </div>

            <div>
              <p className="text-sm font-medium text-foreground">{truck.locationLabel}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Map opens centered on the truck with plant and destination references.
              </p>
            </div>

            <div className="overflow-hidden rounded-lg border">
              <Map
                key={truck.id}
                initialViewState={initialViewState}
                style={{ width: "100%", height: "320px" }}
                mapStyle={MAP_STYLE}
              >
                <NavigationControl position="top-right" showCompass={false} />

                {showPlantMarker && plantPoint ? (
                  <Marker longitude={plantPoint.lng} latitude={plantPoint.lat} anchor="center">
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card shadow-card"
                      aria-label={truck.plantLabel ?? "Plant"}
                    >
                      <Factory className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </Marker>
                ) : null}

                {showDestinationMarker && destinationPoint ? (
                  <Marker longitude={destinationPoint.lng} latitude={destinationPoint.lat} anchor="center">
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-info bg-background shadow-card"
                      aria-label={truck.destinationLabel ?? "Destination"}
                    >
                      <MapPinned className="h-4 w-4 text-info" />
                    </div>
                  </Marker>
                ) : null}

                <Marker longitude={truck.lng} latitude={truck.lat} anchor="center">
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full border-2 border-background shadow-lg",
                      MARKER_TONE[truck.tone],
                    )}
                    aria-label={`${truck.name} current position`}
                  >
                    <Navigation
                      className="h-4 w-4 text-card-foreground"
                      style={{ transform: `rotate(${truck.heading}deg)` }}
                    />
                  </div>
                </Marker>
              </Map>

              <div className="grid gap-3 border-t bg-card px-4 py-3 sm:grid-cols-3">
                <LegendItem
                  label="Truck"
                  value={`${truck.name} · ${truck.locationLabel}`}
                  marker={(
                    <span
                      className={cn("inline-block h-2.5 w-2.5 rounded-full", MARKER_TONE[truck.tone])}
                    />
                  )}
                />
                <LegendItem
                  label="Plant"
                  value={truck.plantLabel ?? "No plant reference"}
                  marker={<span className="inline-block h-2.5 w-2.5 rounded-sm bg-muted-foreground" />}
                />
                <LegendItem
                  label="Destination"
                  value={truck.destinationAddressLabel ?? truck.destinationLabel ?? "No active destination"}
                  marker={<span className="inline-block h-2.5 w-2.5 rounded-full bg-info" />}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SummaryItem
                icon={<UserRound className="h-4 w-4" />}
                label="Driver"
                value={truck.driverName ?? "Unassigned"}
                detail={truck.driverName ? truck.driverInitial : "Assign a driver from the fleet rail."}
              />
              <SummaryItem
                icon={<Route className="h-4 w-4" />}
                label="Assignment"
                value={truck.assignedProjectCode ?? "Unassigned"}
                detail={truck.destinationAddressLabel ?? truck.destinationLabel}
              />
              <SummaryItem
                icon={<TicketIcon className="h-4 w-4" />}
                label="Ticket"
                value={truck.currentTicketCode ?? "No live ticket"}
                detail={truck.metricLabel}
              />
              <SummaryItem
                icon={<Gauge className="h-4 w-4" />}
                label="Speed"
                value={truck.speedLabel}
                detail={Number.isFinite(truck.heading) ? `Heading ${Math.round(truck.heading)}°` : "No heading available"}
              />
              <SummaryItem
                icon={<Factory className="h-4 w-4" />}
                label="Plant"
                value={truck.plantLabel ?? "Unknown plant"}
                detail={showPlantMarker ? "Reference point on the map." : "Truck is effectively at plant."}
              />
              <SummaryItem
                icon={<Clock3 className="h-4 w-4" />}
                label="GPS Update"
                value={truck.lastGpsUpdateLabel}
                detail="Refreshes with live truck list polling/realtime invalidation."
              />
            </div>
          </div>
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">Truck not found.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
