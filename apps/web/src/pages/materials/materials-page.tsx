import type { MaterialConfigViewModel, MaterialCreateInput } from "@dcop/types";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MoreHorizontal, Pencil, Plus, Search, Trash2, FlaskConical } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { MetricCardGrid } from "@/components/metric-card";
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
import { useMaterials } from "@/hooks/use-materials";
import { MaterialForm } from "./components/material-form";

type TypeFilter = "all" | "cement" | "aggregate" | "admixture" | "scm" | "other";

const statusBadgeVariant = {
  active: "success",
  inactive: "secondary",
} as const;

const typeBadgeVariant: Record<string, "info" | "success" | "warning" | "secondary"> = {
  cement: "info",
  coarse_aggregate: "success",
  fine_aggregate: "success",
  water: "secondary",
  admixture: "warning",
  scm: "warning",
  fiber: "info",
  pigment: "info",
};

function matchesTypeFilter(materialType: string, filter: TypeFilter): boolean {
  if (filter === "all") return true;
  if (filter === "cement") return materialType === "cement";
  if (filter === "aggregate") return materialType === "coarse_aggregate" || materialType === "fine_aggregate";
  if (filter === "admixture") return materialType === "admixture";
  if (filter === "scm") return materialType === "scm";
  // "other" = water, fiber, pigment
  return materialType === "water" || materialType === "fiber" || materialType === "pigment";
}

export function MaterialsPage() {
  const navigate = useNavigate();
  const { materials, totalPlantCount, isLoading, error, addMaterial, updateMaterial, deleteMaterial } = useMaterials();

  // Dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<MaterialConfigViewModel | null>(null);
  const [deletingMaterial, setDeletingMaterial] = useState<MaterialConfigViewModel | null>(null);

  // Submission guard
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filters
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  /* ---- Filtered materials ---- */
  const filtered = useMemo(() => {
    let result = materials.filter((m) => matchesTypeFilter(m.materialType, typeFilter));
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (m) =>
          m.code.toLowerCase().includes(q) ||
          m.name.toLowerCase().includes(q) ||
          (m.externalId ?? "").toLowerCase().includes(q) ||
          m.materialTypeLabel.toLowerCase().includes(q),
      );
    }
    return result;
  }, [materials, typeFilter, searchQuery]);

  /* ---- Summary metrics ---- */
  const totalMaterials = materials.length;
  const activeMaterials = materials.filter((m) => m.status === "active").length;
  const fullyAssigned = materials.filter((m) => totalPlantCount > 0 && m.plantCount >= totalPlantCount).length;

  /* ---- Handlers ---- */
  async function handleAdd(values: MaterialCreateInput) {
    setIsSaving(true);
    try {
      await addMaterial(values);
      setAddOpen(false);
      toast.success("Material added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add material.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(values: MaterialCreateInput) {
    if (!editingMaterial) return;
    setIsSaving(true);
    try {
      await updateMaterial(editingMaterial.id, values);
      setEditingMaterial(null);
      toast.success("Material updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update material.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingMaterial) return;
    setIsDeleting(true);
    try {
      await deleteMaterial(deletingMaterial.id);
      setDeletingMaterial(null);
      toast.success("Material deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete material.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading materials...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load materials: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Materials</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your raw ingredients catalog — cement, aggregates, admixtures, and more.
            </p>
          </div>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Material
          </Button>
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total Materials", value: totalMaterials },
            { label: "Active", value: activeMaterials },
            { label: "Fully Assigned", value: fullyAssigned, detail: totalPlantCount > 0 ? `All ${totalPlantCount} plants` : "No plants yet" },
          ]}
        />

        {/* Search + Type filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(["all", "cement", "aggregate", "admixture", "scm", "other"] as const).map((t) => {
              const labels: Record<string, string> = { all: "All", cement: "Cement", aggregate: "Aggregate", admixture: "Admixture", scm: "SCM", other: "Other" };
              return (
                <Button
                  key={t}
                  variant={typeFilter === t ? "default" : "outline"}
                  size="sm"
                  onClick={() => setTypeFilter(t)}
                >
                  {labels[t]}
                </Button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search materials..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Empty state */}
        {materials.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <FlaskConical className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No materials yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first raw material to start building your product catalog.
            </p>
          </Card>
        )}

        {/* Table */}
        {filtered.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Batch / Inventory</TableHead>
                  <TableHead>Plants</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((material) => (
                  <TableRow key={material.id} className="cursor-pointer" onClick={() => navigate(`/materials/${material.id}`)}>
                    <TableCell className="font-medium">{material.code}</TableCell>
                    <TableCell>{material.name}</TableCell>
                    <TableCell>
                      <Badge variant={typeBadgeVariant[material.materialType] ?? "secondary"}>
                        {material.materialTypeLabel}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{material.batchUom} / {material.inventoryUom}</TableCell>
                    <TableCell className="text-muted-foreground">{material.plantCount}/{totalPlantCount}</TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant[material.status]}>
                        {material.status === "active" ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditingMaterial(material)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeletingMaterial(material)}
                          >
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

        {/* Filtered empty state */}
        {materials.length > 0 && filtered.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-muted-foreground">No materials match your filters.</p>
          </Card>
        )}
      </div>

      {/* Add Material dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Material</DialogTitle>
            <DialogDescription>Add a new raw material to your catalog.</DialogDescription>
          </DialogHeader>
          <MaterialForm onSubmit={handleAdd} onCancel={() => setAddOpen(false)} isSubmitting={isSaving} />
        </DialogContent>
      </Dialog>

      {/* Edit Material dialog */}
      <Dialog open={!!editingMaterial} onOpenChange={(open) => { if (!open) setEditingMaterial(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Material</DialogTitle>
            <DialogDescription>Update material details.</DialogDescription>
          </DialogHeader>
          {editingMaterial && (
            <MaterialForm
              key={editingMaterial.id}
              material={editingMaterial}
              onSubmit={handleUpdate}
              onCancel={() => setEditingMaterial(null)}
              isSubmitting={isSaving}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Material confirmation */}
      <Dialog open={!!deletingMaterial} onOpenChange={(open) => { if (!open) setDeletingMaterial(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Material</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingMaterial?.name}</strong> ({deletingMaterial?.code})? This material will be removed from the catalog.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingMaterial(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </AppShell>
  );
}
