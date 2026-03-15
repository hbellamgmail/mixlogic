import type { AreaConfigViewModel, AreaCreateInput, PlantConfigViewModel, PlantCreateInput } from "@dcop/types";
import { lazy, Suspense, useMemo, useState } from "react";
import { Factory, List, Map as MapIcon, MapPin, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { MetricCardGrid } from "@/components/metric-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAreas } from "@/hooks/use-areas";
import { usePlants } from "@/hooks/use-plants";
import { AreaForm } from "./components/area-form";
import { AreaGroupHeader } from "./components/area-group-header";
import { PlantForm } from "./components/plant-form";
import { capitalize, statusBadgeVariant } from "./constants";

const PlantMapView = lazy(() =>
  import("./components/plant-map-view").then((m) => ({ default: m.PlantMapView })),
);

type ViewMode = "list" | "map";

type StatusFilter = "all" | "online" | "offline" | "maintenance";

export function PlantsPage() {
  const { areas, isLoading: areasLoading, error: areasError, addArea, updateArea, deleteArea } = useAreas();
  const { plants, isLoading: plantsLoading, error: plantsError, addPlant, updatePlant, deletePlant } = usePlants();

  const isLoading = areasLoading || plantsLoading;
  const error = areasError || plantsError;

  // Collapse state: all expanded by default
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // Area dialogs
  const [addAreaOpen, setAddAreaOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<AreaConfigViewModel | null>(null);
  const [deletingArea, setDeletingArea] = useState<AreaConfigViewModel | null>(null);

  // Plant dialogs
  const [addPlantAreaId, setAddPlantAreaId] = useState<string | null>(null);
  const [editingPlant, setEditingPlant] = useState<PlantConfigViewModel | null>(null);
  const [deletingPlant, setDeletingPlant] = useState<PlantConfigViewModel | null>(null);

  // Submission guard
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // View mode
  const [viewMode, setViewMode] = useState<ViewMode>("list");

  // Filters
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  /* ---- Filtered plants ---- */
  const filtered = useMemo(() => {
    let result = statusFilter === "all" ? plants : plants.filter((p) => p.status === statusFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.externalId && p.externalId.toLowerCase().includes(q)) ||
          (p.areaName && p.areaName.toLowerCase().includes(q)) ||
          (p.addressLabel && p.addressLabel.toLowerCase().includes(q)) ||
          (p.phone && p.phone.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [plants, statusFilter, searchQuery]);

  function toggleArea(areaId: string) {
    setCollapsed((prev) => ({ ...prev, [areaId]: !prev[areaId] }));
  }

  /* ---- Summary metrics ---- */
  const totalPlants = plants.length;
  const onlinePlants = plants.filter((p) => p.status === "online").length;
  const offlinePlants = plants.filter((p) => p.status === "offline").length;
  const maintenancePlants = plants.filter((p) => p.status === "maintenance").length;
  const totalCapacity = plants.reduce((sum, p) => sum + (p.maxDailyCapacityYd ?? 0), 0);
  const totalLanes = plants.reduce((sum, p) => sum + (p.batchLaneCount ?? 0), 0);

  /* ---- Area handlers ---- */
  async function handleAddArea(values: AreaCreateInput) {
    setIsSaving(true);
    try {
      await addArea(values);
      setAddAreaOpen(false);
      toast.success("Area added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add area.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdateArea(values: AreaCreateInput) {
    if (!editingArea) return;
    setIsSaving(true);
    try {
      await updateArea(editingArea.id, values);
      setEditingArea(null);
      toast.success("Area updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update area.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDeleteArea() {
    if (!deletingArea) return;
    const areaPlants = plants.filter((p) => p.areaId === deletingArea.id);
    if (areaPlants.length > 0) {
      toast.error("Cannot delete an area that still has plants. Remove or reassign all plants first.");
      return;
    }
    setIsDeleting(true);
    try {
      await deleteArea(deletingArea.id);
      setDeletingArea(null);
      toast.success("Area deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete area.");
    } finally {
      setIsDeleting(false);
    }
  }

  /* ---- Plant handlers ---- */
  async function handleAddPlant(values: PlantCreateInput) {
    setIsSaving(true);
    try {
      await addPlant(values);
      setAddPlantAreaId(null);
      toast.success("Plant added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add plant.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdatePlant(values: PlantCreateInput) {
    if (!editingPlant) return;
    setIsSaving(true);
    try {
      await updatePlant(editingPlant.id, values);
      setEditingPlant(null);
      toast.success("Plant updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update plant.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDeletePlant() {
    if (!deletingPlant) return;
    setIsDeleting(true);
    try {
      await deletePlant(deletingPlant.id);
      setDeletingPlant(null);
      toast.success("Plant deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete plant.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading plants...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load plants: {error.message}
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Plants</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your areas and batch plants.
            </p>
          </div>
          <Button onClick={() => setAddAreaOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Area
          </Button>
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total Plants", value: totalPlants },
            { label: "Online", value: onlinePlants },
            { label: "Maintenance", value: maintenancePlants },
            { label: "Offline", value: offlinePlants },
            { label: "Capacity", value: totalCapacity, detail: "yd/day" },
            { label: "Lanes", value: totalLanes },
          ]}
        />

        {/* Search + Status filter + View toggle */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "online", "maintenance", "offline"] as const).map((s) => (
              <Button
                key={s}
                variant={statusFilter === s ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter(s)}
              >
                {s === "all" ? "All" : capitalize(s)}
              </Button>
            ))}

            <div className="ml-2 h-5 w-px bg-border" />

            {/* View toggle */}
            <div className="inline-flex rounded-md border">
              <Button
                variant={viewMode === "list" ? "default" : "ghost"}
                size="sm"
                className="rounded-r-none border-0"
                onClick={() => setViewMode("list")}
              >
                <List className="mr-1.5 h-3.5 w-3.5" />
                List
              </Button>
              <Button
                variant={viewMode === "map" ? "default" : "ghost"}
                size="sm"
                className="rounded-l-none border-0"
                onClick={() => setViewMode("map")}
              >
                <MapIcon className="mr-1.5 h-3.5 w-3.5" />
                Map
              </Button>
            </div>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search plants..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Empty state */}
        {areas.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <MapPin className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No areas yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first area to start organizing plants.
            </p>
          </Card>
        )}

        {/* Map view */}
        {viewMode === "map" && areas.length > 0 && (
          <Suspense fallback={<div className="flex h-[560px] items-center justify-center rounded-lg border"><p className="text-sm text-muted-foreground">Loading map...</p></div>}>
            <PlantMapView
              plants={filtered}
              onEditPlant={(plant) => setEditingPlant(plant)}
            />
          </Suspense>
        )}

        {/* List view — Area groups */}
        {viewMode === "list" && areas.map((area) => {
          const areaPlants = filtered.filter((p) => p.areaId === area.id);
          const allAreaPlants = plants.filter((p) => p.areaId === area.id);
          const isOpen = !collapsed[area.id];
          const isFiltered = statusFilter !== "all" || searchQuery.trim() !== "";
          const showArea = !isFiltered || areaPlants.length > 0;

          if (!showArea) return null;

          return (
            <Collapsible key={area.id} open={isOpen} onOpenChange={() => toggleArea(area.id)}>
              <AreaGroupHeader
                area={{ ...area, plantCount: allAreaPlants.length }}
                isOpen={isOpen}
                onEdit={() => setEditingArea(area)}
                onDelete={() => setDeletingArea(area)}
                onAddPlant={() => setAddPlantAreaId(area.id)}
              />

              <CollapsibleContent>
                {areaPlants.length === 0 ? (
                  <div className="ml-9 rounded-b-lg border border-t-0 bg-card px-4 py-6 text-center">
                    <Factory className="mx-auto mb-2 h-6 w-6 text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">
                      {isFiltered ? "No matching plants in this area." : "No plants in this area yet."}
                    </p>
                  </div>
                ) : (
                  <div className="ml-9 overflow-hidden rounded-b-lg border border-t-0 bg-card">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>External ID</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Location</TableHead>
                          <TableHead>Hours</TableHead>
                          <TableHead>Lanes</TableHead>
                          <TableHead>Capacity</TableHead>
                          <TableHead>Batch</TableHead>
                          <TableHead className="w-12" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {areaPlants.map((plant) => (
                          <TableRow key={plant.id}>
                            <TableCell className="font-medium">{plant.name}</TableCell>
                            <TableCell className="text-muted-foreground">{plant.externalId}</TableCell>
                            <TableCell>
                              <Badge variant={statusBadgeVariant[plant.status]}>
                                {capitalize(plant.status)}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">{plant.addressLabel ?? plant.locationLabel}</TableCell>
                            <TableCell className="text-muted-foreground">{plant.operatingHoursLabel ?? "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{plant.batchLaneCount ?? "—"}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {plant.maxDailyCapacityYd ? `${plant.maxDailyCapacityYd.toLocaleString()} yd` : "—"}
                            </TableCell>
                            <TableCell>
                              <span
                                className={`inline-block h-2.5 w-2.5 rounded-full ${
                                  plant.batchPanelEnabled && plant.batchPanelIp
                                    ? "bg-emerald-500"
                                    : "bg-zinc-300 dark:bg-zinc-600"
                                }`}
                                title={plant.batchPanelLabel ?? "Not configured"}
                              />
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => setEditingPlant(plant)}>
                                    <Pencil className="mr-2 h-4 w-4" />
                                    Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingPlant(plant)}>
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </div>

      {/* Add Area dialog */}
      <Dialog open={addAreaOpen} onOpenChange={setAddAreaOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Area</DialogTitle>
            <DialogDescription>Create a new dispatch area to group plants.</DialogDescription>
          </DialogHeader>
          <AreaForm onSubmit={handleAddArea} onCancel={() => setAddAreaOpen(false)} isSubmitting={isSaving} />
        </DialogContent>
      </Dialog>

      {/* Edit Area dialog */}
      <Dialog open={!!editingArea} onOpenChange={(open) => { if (!open) setEditingArea(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Area</DialogTitle>
            <DialogDescription>Update area details.</DialogDescription>
          </DialogHeader>
          {editingArea && (
            <AreaForm
              key={editingArea.id}
              area={editingArea}
              onSubmit={handleUpdateArea}
              onCancel={() => setEditingArea(null)}
              isSubmitting={isSaving}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Area confirmation */}
      <Dialog open={!!deletingArea} onOpenChange={(open) => { if (!open) setDeletingArea(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Area</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingArea?.name}</strong>? All plants must be removed or reassigned first.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingArea(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDeleteArea} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Plant dialog */}
      <Dialog open={!!addPlantAreaId} onOpenChange={(open) => { if (!open) setAddPlantAreaId(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Plant</DialogTitle>
            <DialogDescription>Register a new batch plant in {areas.find((a) => a.id === addPlantAreaId)?.name ?? "this area"}.</DialogDescription>
          </DialogHeader>
          {addPlantAreaId && (
            <PlantForm
              key={addPlantAreaId}
              areaId={addPlantAreaId}
              onSubmit={handleAddPlant}
              onCancel={() => setAddPlantAreaId(null)}
              isSubmitting={isSaving}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Plant dialog */}
      <Dialog open={!!editingPlant} onOpenChange={(open) => { if (!open) setEditingPlant(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Plant</DialogTitle>
            <DialogDescription>Update plant details.</DialogDescription>
          </DialogHeader>
          {editingPlant && (
            <PlantForm
              key={editingPlant.id}
              plant={editingPlant}
              areaId={editingPlant.areaId}
              onSubmit={handleUpdatePlant}
              onCancel={() => setEditingPlant(null)}
              isSubmitting={isSaving}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Plant confirmation */}
      <Dialog open={!!deletingPlant} onOpenChange={(open) => { if (!open) setDeletingPlant(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Plant</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingPlant?.name}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingPlant(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDeletePlant} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </AppShell>
  );
}
