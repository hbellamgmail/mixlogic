import type { AreaConfigViewModel, AreaCreateInput, PlantCatalogQueryInput, PlantConfigViewModel, PlantCreateInput } from "@dcop/types";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Factory, List, Map as MapIcon, MapPin, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import type { FilterDimension, FilterState } from "@/components/faceted-filter";
import { FilterBar } from "@/components/filter-bar";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
import { statusBadgeVariant } from "./constants";
import { capitalize } from "@/lib/format";

const PlantMapView = lazy(() =>
  import("./components/plant-map-view").then((m) => ({ default: m.PlantMapView })),
);

type ViewMode = "list" | "map";

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "status",
    label: "Status",
    options: [
      { value: "online", label: "Online" },
      { value: "offline", label: "Offline" },
      { value: "maintenance", label: "Maintenance" },
    ],
  },
];

const PAGE_SIZE = 50;

/* ---- Convert FilterState Sets → sorted arrays for API ---- */
function toFilterValues<T extends string>(values: Set<string> | undefined): T[] | undefined {
  if (!values || values.size === 0) return undefined;
  return Array.from(values).sort() as T[];
}

export function PlantsPage() {
  const { can } = useAuth();
  const canWrite = can("plant_ops", "write");
  const canDelete = can("plant_ops", "delete");

  const { areas, isLoading: areasLoading, error: areasError, addArea, updateArea, deleteArea } = useAreas();

  // Collapse state: all expanded by default
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // Area sheets / dialogs
  const [addAreaOpen, setAddAreaOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<AreaConfigViewModel | null>(null);
  const [deletingArea, setDeletingArea] = useState<AreaConfigViewModel | null>(null);

  // Plant sheets / dialogs
  const [addPlantAreaId, setAddPlantAreaId] = useState<string | null>(null);
  const [editingPlant, setEditingPlant] = useState<PlantConfigViewModel | null>(null);
  const [deletingPlant, setDeletingPlant] = useState<PlantConfigViewModel | null>(null);

  // Submission guards
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // View mode
  const [viewMode, setViewMode] = useState<ViewMode>("list");

  // Filters
  const [filters, setFilters] = useState<FilterState>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");

  // Pagination
  const [page, setPage] = useState(1);

  // Debounce search (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset page on filter/search change
  useEffect(() => {
    setPage(1);
  }, [filters, debouncedSearchQuery]);

  /* ---- Build server catalog input ---- */
  const statuses = useMemo(() => toFilterValues<"online" | "offline" | "maintenance">(filters.status), [filters.status]);

  const catalogInput = useMemo<PlantCatalogQueryInput>(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      statuses,
    }),
    [page, debouncedSearchQuery, statuses],
  );

  const {
    plants,
    allPlants,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isFetching,
    isLoading: plantsLoading,
    error: plantsError,
    addPlant,
    updatePlant,
    deletePlant,
  } = usePlants(catalogInput);

  const isLoading = areasLoading || plantsLoading;
  const error = areasError || plantsError;

  // Clamp page when totalPages changes
  const currentPage = useMemo(() => Math.min(page, Math.max(totalPages, 1)), [page, totalPages]);
  useEffect(() => {
    if (page > Math.max(totalPages, 1)) {
      setPage(Math.max(totalPages, 1));
    }
  }, [page, totalPages]);

  const pageStart = totalItems === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = totalItems === 0 ? 0 : Math.min(currentPage * PAGE_SIZE, totalItems);

  function toggleArea(areaId: string) {
    setCollapsed((prev) => ({ ...prev, [areaId]: !prev[areaId] }));
  }

  /* ---- Summary metrics ---- */
  const totalPlants = allPlants.length;
  const onlinePlants = allPlants.filter((p) => p.status === "online").length;
  const offlinePlants = allPlants.filter((p) => p.status === "offline").length;
  const maintenancePlants = allPlants.filter((p) => p.status === "maintenance").length;
  const totalCapacity = allPlants.reduce((sum, p) => sum + (p.maxDailyCapacityYd ?? 0), 0);
  const totalLanes = allPlants.reduce((sum, p) => sum + (p.batchLaneCount ?? 0), 0);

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
    const areaPlants = allPlants.filter((p) => p.areaId === deletingArea.id);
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

  const isFiltered = Object.values(filters).some((s) => s && s.size > 0) || debouncedSearchQuery !== "";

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
          {canWrite && (
            areas.length > 0 ? (
              <div className="flex items-center gap-2">
                <Button onClick={() => setAddPlantAreaId(areas[0]?.id ?? null)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Plant
                </Button>
                <Button variant="outline" onClick={() => setAddAreaOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Area
                </Button>
              </div>
            ) : (
              <Button onClick={() => setAddAreaOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Area
              </Button>
            )
          )}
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

        {areas.length > 0 && (
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
          <TabsList>
            <TabsTrigger value="list">
              <List className="mr-1.5 h-3.5 w-3.5" />
              List
            </TabsTrigger>
            <TabsTrigger value="map">
              <MapIcon className="mr-1.5 h-3.5 w-3.5" />
              Map
            </TabsTrigger>
          </TabsList>

          <TabsContent value="list">
            <div className="space-y-4">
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

              {/* Filters */}
              <FilterBar
                dimensions={FILTER_DIMENSIONS}
                filters={filters}
                onFiltersChange={setFilters}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search plants..."
              />

              {/* Area groups */}
              {areas.map((area) => {
          const areaPlants = plants.filter((p) => p.areaId === area.id);
          const allAreaPlants = allPlants.filter((p) => p.areaId === area.id);
          const isOpen = !collapsed[area.id];
          const showArea = !isFiltered || areaPlants.length > 0;

          if (!showArea) return null;

          return (
            <Collapsible key={area.id} open={isOpen} onOpenChange={() => toggleArea(area.id)}>
              <AreaGroupHeader
                area={{ ...area, plantCount: allAreaPlants.length }}
                isOpen={isOpen}
                canWrite={canWrite}
                canDelete={canDelete}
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
                            {canWrite && (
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
                                    {canDelete && <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingPlant(plant)}>
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Delete
                                    </DropdownMenuItem>}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </TableCell>
                            )}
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

        {/* Pagination footer */}
        {plants.length > 0 && (
          <div className="flex flex-col gap-3 rounded-lg border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-muted-foreground">
              Showing {pageStart}–{pageEnd} of {totalItems} plants
              {isFetching ? " · Updating..." : ""}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              <span className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(Math.max(currentPage - 1, 1))}
                  disabled={!hasPrevious || isFetching}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={!hasNext || isFetching}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}

              {/* Filtered empty state */}
              {totalPlants > 0 && plants.length === 0 && (
                <Card className="flex flex-col items-center justify-center py-12 text-center">
                  <p className="text-sm font-medium">No matching plants</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try adjusting your filters or search query.
                  </p>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="map">
            <Suspense fallback={<div className="flex h-[560px] items-center justify-center rounded-lg border"><p className="text-sm text-muted-foreground">Loading map...</p></div>}>
              <PlantMapView
                plants={plants}
                onEditPlant={(plant) => setEditingPlant(plant)}
              />
            </Suspense>
          </TabsContent>
        </Tabs>
        )}
      </div>

      {/* Add Area sheet */}
      <Sheet open={addAreaOpen} onOpenChange={setAddAreaOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Add Area</SheetTitle>
            <SheetDescription>Create a new dispatch area to group plants.</SheetDescription>
          </SheetHeader>
          <AreaForm onSubmit={handleAddArea} onCancel={() => setAddAreaOpen(false)} isSubmitting={isSaving} />
        </SheetContent>
      </Sheet>

      {/* Edit Area sheet */}
      <Sheet open={!!editingArea} onOpenChange={(open) => { if (!open) setEditingArea(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Area</SheetTitle>
            <SheetDescription>Update area details.</SheetDescription>
          </SheetHeader>
          {editingArea && (
            <AreaForm
              key={editingArea.id}
              area={editingArea}
              onSubmit={handleUpdateArea}
              onCancel={() => setEditingArea(null)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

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

      {/* Add Plant sheet */}
      <Sheet open={!!addPlantAreaId} onOpenChange={(open) => { if (!open) setAddPlantAreaId(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Add Plant</SheetTitle>
            <SheetDescription>Register a new batch plant and assign it to an area.</SheetDescription>
          </SheetHeader>
          {addPlantAreaId && (
            <PlantForm
              key={addPlantAreaId}
              areaId={addPlantAreaId}
              areas={areas}
              onSubmit={handleAddPlant}
              onCancel={() => setAddPlantAreaId(null)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Edit Plant sheet */}
      <Sheet open={!!editingPlant} onOpenChange={(open) => { if (!open) setEditingPlant(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Plant</SheetTitle>
            <SheetDescription>Update plant details.</SheetDescription>
          </SheetHeader>
          {editingPlant && (
            <PlantForm
              key={editingPlant.id}
              plant={editingPlant}
              areaId={editingPlant.areaId}
              areas={areas}
              onSubmit={handleUpdatePlant}
              onCancel={() => setEditingPlant(null)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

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
