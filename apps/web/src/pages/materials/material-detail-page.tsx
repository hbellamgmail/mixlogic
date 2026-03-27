import type { MaterialCreateInput, PlantMaterialConfigViewModel } from "@dcop/types";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMaterialDetail } from "@/hooks/use-material-detail";
import { MaterialForm } from "./components/material-form";
import { PlantMaterialForm } from "./components/plant-material-form";

const materialTypeLabels: Record<string, string> = {
  cement: "Cement",
  coarse_aggregate: "Coarse Aggregate",
  fine_aggregate: "Fine Aggregate",
  water: "Water",
  admixture: "Admixture",
  scm: "SCM",
  fiber: "Fiber",
  pigment: "Pigment",
};

export function MaterialDetailPage() {
  const { id } = useParams();
  const materialId = id ?? "";

  const {
    material,
    plantAssignments,
    unassignedPlants,
    isLoading,
    error,
    assignToPlant,
    bulkAssignToAllPlants,
    updateAssignment,
    removeAssignment,
    updateMaterial,
  } = useMaterialDetail(materialId);

  // Dialog state
  const [editMaterialOpen, setEditMaterialOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<PlantMaterialConfigViewModel | null>(null);
  const [removingAssignment, setRemovingAssignment] = useState<PlantMaterialConfigViewModel | null>(null);

  // Submission guards
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isBulkAssigning, setIsBulkAssigning] = useState(false);

  const isAggregate = material?.materialType === "coarse_aggregate" || material?.materialType === "fine_aggregate";

  /* ---- Handlers ---- */
  async function handleUpdateMaterial(values: MaterialCreateInput) {
    setIsSaving(true);
    try {
      await updateMaterial({ materialId, ...values });
      setEditMaterialOpen(false);
      toast.success("Material updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update material.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAssign(values: Record<string, unknown>) {
    setIsSaving(true);
    try {
      await assignToPlant(values as Parameters<typeof assignToPlant>[0]);
      setAssignOpen(false);
      toast.success("Material assigned to plant.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to assign material.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdateAssignment(values: Record<string, unknown>) {
    if (!editingAssignment) return;
    setIsSaving(true);
    try {
      await updateAssignment(editingAssignment.id, values as Parameters<typeof updateAssignment>[1]);
      setEditingAssignment(null);
      toast.success("Assignment updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update assignment.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmRemove() {
    if (!removingAssignment) return;
    setIsRemoving(true);
    try {
      await removeAssignment(removingAssignment.id);
      setRemovingAssignment(null);
      toast.success("Material removed from plant.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove assignment.");
    } finally {
      setIsRemoving(false);
    }
  }

  async function handleBulkAssign() {
    setIsBulkAssigning(true);
    try {
      await bulkAssignToAllPlants();
      toast.success(`Assigned to ${unassignedPlants.length} plant${unassignedPlants.length !== 1 ? "s" : ""}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to bulk assign.");
    } finally {
      setIsBulkAssigning(false);
    }
  }

  /* ---- Loading / Error / Not Found ---- */
  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading material...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load material: {error.message}
        </p>
      </AppShell>
    );
  }

  if (!material) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-lg font-medium">Material not found</p>
          <Link to="/materials" className="text-sm underline">Back to Materials</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back link + header */}
        <div>
          <Link to="/materials" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Back to Materials
          </Link>

          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                {material.name} <span className="text-muted-foreground">({material.code})</span>
              </h1>
              <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                <Badge variant="info">{materialTypeLabels[material.materialType] ?? material.materialType}</Badge>
                {material.subType && <span>{material.subType}</span>}
                <span>·</span>
                <span>Batch: {material.batchUom} · Inv: {material.inventoryUom}</span>
                <span>·</span>
                <Badge variant={material.status === "active" ? "success" : "secondary"}>
                  {material.status === "active" ? "Active" : "Inactive"}
                </Badge>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setEditMaterialOpen(true)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="details">
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="assignments">
              Plant Assignments ({plantAssignments.length})
            </TabsTrigger>
          </TabsList>

          {/* Details tab */}
          <TabsContent value="details">
            <div className="space-y-4">
              {/* Identity */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identity</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Code</p>
                    <p className="mt-1 text-sm">{material.code}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Name</p>
                    <p className="mt-1 text-sm">{material.name}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">External ID</p>
                    <p className="mt-1 text-sm">{material.externalId}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Type</p>
                    <p className="mt-1 text-sm">{materialTypeLabels[material.materialType] ?? material.materialType}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Sub-Type</p>
                    <p className="mt-1 text-sm">{material.subType ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Status</p>
                    <p className="mt-1 text-sm">{material.status === "active" ? "Active" : "Inactive"}</p>
                  </div>
                </div>
              </Card>

              {/* Units of Measure */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Units of Measure</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Batch</p>
                    <p className="mt-1 text-sm">{material.batchUom}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Inventory</p>
                    <p className="mt-1 text-sm">{material.inventoryUom}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Dosage</p>
                    <p className="mt-1 text-sm">{material.dosageUom}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Purchase</p>
                    <p className="mt-1 text-sm">{material.purchaseUom}</p>
                  </div>
                </div>
                {material.batchToInventoryFactor != null && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Batch → Inventory Factor</p>
                    <p className="mt-1 text-sm">{material.batchToInventoryFactor} <span className="text-xs text-muted-foreground">(auto-computed)</span></p>
                  </div>
                )}
              </Card>
            </div>
          </TabsContent>

          {/* Plant Assignments tab */}
          <TabsContent value="assignments">
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {plantAssignments.length === 0
                    ? "No plants have this material assigned yet."
                    : `Assigned to ${plantAssignments.length} plant${plantAssignments.length !== 1 ? "s" : ""}.`}
                </p>
                <div className="flex gap-2">
                  {unassignedPlants.length > 1 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleBulkAssign}
                      disabled={isBulkAssigning}
                    >
                      {isBulkAssigning ? "Assigning..." : `Assign All (${unassignedPlants.length} plants)`}
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setAssignOpen(true)} disabled={unassignedPlants.length === 0}>
                    <Plus className="mr-2 h-4 w-4" />
                    Assign to Plant
                  </Button>
                </div>
              </div>

              {/* Assignments table */}
              {plantAssignments.length > 0 && (
                <div className="overflow-hidden rounded-lg border bg-card">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Plant</TableHead>
                        <TableHead>Supplier</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead>Cost/{material.purchaseUom}</TableHead>
                        <TableHead>Storage</TableHead>
                        <TableHead>Level</TableHead>
                        {isAggregate && <TableHead>Moisture</TableHead>}
                        <TableHead className="w-12" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {plantAssignments.map((pa) => (
                        <TableRow key={pa.id}>
                          <TableCell className="font-medium">{pa.plantName}</TableCell>
                          <TableCell className="text-muted-foreground">{pa.supplier ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground">{pa.source ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground">{pa.costLabel}</TableCell>
                          <TableCell className="text-muted-foreground">{pa.storageLocation ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {pa.levelPct != null
                              ? `${pa.levelPct}% (${pa.currentLevel}/${pa.capacity})`
                              : "—"}
                          </TableCell>
                          {isAggregate && (
                            <TableCell className="text-muted-foreground">
                              {pa.currentMoisturePct != null ? `${pa.currentMoisturePct}%` : "—"}
                            </TableCell>
                          )}
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => setEditingAssignment(pa)}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setRemovingAssignment(pa)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Remove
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

              {/* Unassigned plants hint */}
              {unassignedPlants.length > 0 && plantAssignments.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Not assigned to: {unassignedPlants.map((p) => p.name).join(", ")}
                </p>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Material sheet */}
      <Sheet open={editMaterialOpen} onOpenChange={setEditMaterialOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Material</SheetTitle>
            <SheetDescription>Update material details.</SheetDescription>
          </SheetHeader>
          {material && (
            <MaterialForm
              key={material.id}
              material={{
                id: material.id,
                code: material.code,
                name: material.name,
                externalId: material.externalId,
                materialType: material.materialType,
                materialTypeLabel: materialTypeLabels[material.materialType] ?? material.materialType,
                subType: material.subType,
                batchUom: material.batchUom,
                inventoryUom: material.inventoryUom,
                dosageUom: material.dosageUom,
                purchaseUom: material.purchaseUom,
                status: material.status,
                statusTone: material.status === "active" ? "success" : "neutral",
                sortOrder: material.sortOrder,
                plantCount: plantAssignments.length,
                lastUpdateLabel: "",
              }}
              onSubmit={handleUpdateMaterial}
              onCancel={() => setEditMaterialOpen(false)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Assign to Plant sheet */}
      <Sheet open={assignOpen} onOpenChange={setAssignOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Assign to Plant</SheetTitle>
            <SheetDescription>
              Assign <strong>{material.name}</strong> to a plant with supplier, cost, and storage details.
            </SheetDescription>
          </SheetHeader>
          <PlantMaterialForm
            materialId={materialId}
            unitOfMeasure={material.purchaseUom}
            isAggregate={isAggregate}
            availablePlants={unassignedPlants}
            onSubmit={handleAssign}
            onCancel={() => setAssignOpen(false)}
            isSubmitting={isSaving}
          />
        </SheetContent>
      </Sheet>

      {/* Edit Assignment sheet */}
      <Sheet open={!!editingAssignment} onOpenChange={(open) => { if (!open) setEditingAssignment(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Assignment</SheetTitle>
            <SheetDescription>
              Update {material.name} at {editingAssignment?.plantName}.
            </SheetDescription>
          </SheetHeader>
          {editingAssignment && (
            <PlantMaterialForm
              key={editingAssignment.id}
              assignment={editingAssignment}
              materialId={materialId}
              unitOfMeasure={material.purchaseUom}
              isAggregate={isAggregate}
              availablePlants={[]}
              onSubmit={handleUpdateAssignment}
              onCancel={() => setEditingAssignment(null)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Remove Assignment confirmation */}
      <Dialog open={!!removingAssignment} onOpenChange={(open) => { if (!open) setRemovingAssignment(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove from Plant</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove <strong>{material.name}</strong> from <strong>{removingAssignment?.plantName}</strong>? This will delete the supplier, cost, and inventory data for this assignment.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRemovingAssignment(null)} disabled={isRemoving}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmRemove} disabled={isRemoving}>
              {isRemoving ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
