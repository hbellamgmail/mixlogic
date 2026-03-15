import type { AreaConfigViewModel, AreaCreateInput, PlantConfigViewModel, PlantCreateInput } from "@dcop/types";
import { useState } from "react";
import { Factory, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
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

const statusBadgeVariant = {
  online: "success",
  maintenance: "warning",
  offline: "danger",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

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

  // Plant dialogs
  const [addPlantAreaId, setAddPlantAreaId] = useState<string | null>(null);
  const [editingPlant, setEditingPlant] = useState<PlantConfigViewModel | null>(null);

  // Delete confirmations
  const [deletingArea, setDeletingArea] = useState<AreaConfigViewModel | null>(null);
  const [deletingPlant, setDeletingPlant] = useState<PlantConfigViewModel | null>(null);

  // Submission guard
  const [isSaving, setIsSaving] = useState(false);

  function toggleArea(areaId: string) {
    setCollapsed((prev) => ({ ...prev, [areaId]: !prev[areaId] }));
  }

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
    setIsSaving(true);
    try {
      await deleteArea(deletingArea.id);
      setDeletingArea(null);
      toast.success("Area deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete area.");
    } finally {
      setIsSaving(false);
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
    setIsSaving(true);
    try {
      await deletePlant(deletingPlant.id);
      setDeletingPlant(null);
      toast.success("Plant deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete plant.");
    } finally {
      setIsSaving(false);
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

        {/* Area groups */}
        {areas.map((area) => {
          const areaPlants = plants.filter((p) => p.areaId === area.id);
          const isOpen = !collapsed[area.id];

          return (
            <Collapsible key={area.id} open={isOpen} onOpenChange={() => toggleArea(area.id)}>
              <AreaGroupHeader
                area={{ ...area, plantCount: areaPlants.length }}
                isOpen={isOpen}
                onEdit={() => setEditingArea(area)}
                onDelete={() => setDeletingArea(area)}
                onAddPlant={() => setAddPlantAreaId(area.id)}
              />

              <CollapsibleContent>
                {areaPlants.length === 0 ? (
                  <div className="ml-9 rounded-b-lg border border-t-0 bg-card px-4 py-6 text-center">
                    <Factory className="mx-auto mb-2 h-6 w-6 text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">No plants in this area yet.</p>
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
                          <TableHead>Batch</TableHead>
                          <TableHead className="w-10" />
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
                            <TableCell className="text-muted-foreground">{plant.operatingHoursLabel ?? "-"}</TableCell>
                            <TableCell className="text-muted-foreground">{plant.batchLaneCount}</TableCell>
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
                              <div className="flex items-center gap-1">
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingPlant(plant)}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => setDeletingPlant(plant)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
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

      {/* Delete Area confirmation */}
      <Dialog open={!!deletingArea} onOpenChange={(open) => { if (!open) setDeletingArea(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Area</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingArea?.name}</strong>?
              {(deletingArea?.plantCount ?? 0) > 0 && (
                <> This area has {deletingArea?.plantCount} plant(s) assigned. You must reassign or remove them first.</>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDeletingArea(null)} disabled={isSaving}>Cancel</Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDeleteArea} disabled={isSaving}>
              {isSaving ? "Deleting..." : "Delete Area"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Plant confirmation */}
      <Dialog open={!!deletingPlant} onOpenChange={(open) => { if (!open) setDeletingPlant(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Plant</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingPlant?.name}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDeletingPlant(null)} disabled={isSaving}>Cancel</Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDeletePlant} disabled={isSaving}>
              {isSaving ? "Deleting..." : "Delete Plant"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
