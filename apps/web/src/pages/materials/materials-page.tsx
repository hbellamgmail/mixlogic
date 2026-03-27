import type { MaterialCatalogQueryInput, MaterialConfigViewModel, MaterialCreateInput, MaterialStatus, MaterialType } from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FlaskConical, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import { FilterBar } from "@/components/filter-bar";
import type { FilterDimension, FilterState } from "@/components/faceted-filter";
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
import { useMaterials } from "@/hooks/use-materials";
import { MaterialForm } from "./components/material-form";

const PAGE_SIZE = 50;

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "materialType",
    label: "Material Type",
    searchable: true,
    options: [
      { value: "cement", label: "Cement" },
      { value: "coarse_aggregate", label: "Coarse Aggregate" },
      { value: "fine_aggregate", label: "Fine Aggregate" },
      { value: "water", label: "Water" },
      { value: "admixture", label: "Admixture" },
      { value: "scm", label: "SCM" },
      { value: "fiber", label: "Fiber" },
      { value: "pigment", label: "Pigment" },
    ],
  },
  {
    key: "status",
    label: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
    ],
  },
];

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

/* ---- Convert FilterState Sets → sorted arrays for API ---- */
function toFilterValues<T extends string>(values: Set<string> | undefined): T[] | undefined {
  if (!values || values.size === 0) return undefined;
  return Array.from(values).sort() as T[];
}

export function MaterialsPage() {
  const { can } = useAuth();
  const canWrite = can("materials", "write");
  const canDelete = can("materials", "delete");
  const navigate = useNavigate();

  // Sheets / dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<MaterialConfigViewModel | null>(null);
  const [deletingMaterial, setDeletingMaterial] = useState<MaterialConfigViewModel | null>(null);

  // Submission guard
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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
  const materialTypes = useMemo(() => toFilterValues<MaterialType>(filters.materialType), [filters.materialType]);
  const statuses = useMemo(() => toFilterValues<MaterialStatus>(filters.status), [filters.status]);

  const catalogInput = useMemo<MaterialCatalogQueryInput>(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      materialTypes,
      statuses,
    }),
    [page, debouncedSearchQuery, materialTypes, statuses],
  );

  const {
    materials,
    allMaterials,
    totalPlantCount,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isFetching,
    isLoading,
    error,
    addMaterial,
    updateMaterial,
    deleteMaterial,
  } = useMaterials(catalogInput);

  // Clamp page when totalPages changes
  const currentPage = useMemo(() => Math.min(page, Math.max(totalPages, 1)), [page, totalPages]);
  useEffect(() => {
    if (page > Math.max(totalPages, 1)) {
      setPage(Math.max(totalPages, 1));
    }
  }, [page, totalPages]);

  const pageStart = totalItems === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = totalItems === 0 ? 0 : Math.min(currentPage * PAGE_SIZE, totalItems);

  /* ---- Summary metrics (from unfiltered list) ---- */
  const totalMaterials = allMaterials.length;
  const activeMaterials = allMaterials.filter((m) => m.status === "active").length;
  const fullyAssigned = allMaterials.filter((m) => totalPlantCount > 0 && m.plantCount >= totalPlantCount).length;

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
          {canWrite && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Material
            </Button>
          )}
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total Materials", value: totalMaterials },
            { label: "Active", value: activeMaterials },
            { label: "Fully Assigned", value: fullyAssigned, detail: totalPlantCount > 0 ? `All ${totalPlantCount} plants` : "No plants yet" },
          ]}
        />

        {/* Filters */}
        <FilterBar
          dimensions={FILTER_DIMENSIONS}
          filters={filters}
          onFiltersChange={setFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search materials..."
        />

        {/* Empty state */}
        {totalMaterials === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <FlaskConical className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No materials yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first raw material to start building your product catalog.
            </p>
          </Card>
        )}

        {/* Table */}
        {materials.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-card">
            <div className="overflow-x-auto">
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
                  {materials.map((material) => (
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
                      {canWrite && (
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
                              {canDelete && <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setDeletingMaterial(material)}
                              >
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

            {/* Pagination footer */}
            <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-muted-foreground">
                Showing {pageStart}–{pageEnd} of {totalItems} materials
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
          </div>
        )}

        {/* Filtered empty state */}
        {totalMaterials > 0 && materials.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching materials</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or search query.
            </p>
          </Card>
        )}
      </div>

      {/* Add Material sheet */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Add Material</SheetTitle>
            <SheetDescription>Add a new raw material to your catalog.</SheetDescription>
          </SheetHeader>
          <MaterialForm onSubmit={handleAdd} onCancel={() => setAddOpen(false)} isSubmitting={isSaving} />
        </SheetContent>
      </Sheet>

      {/* Edit Material sheet */}
      <Sheet open={!!editingMaterial} onOpenChange={(open) => { if (!open) setEditingMaterial(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Material</SheetTitle>
            <SheetDescription>Update material details.</SheetDescription>
          </SheetHeader>
          {editingMaterial && (
            <MaterialForm
              key={editingMaterial.id}
              material={editingMaterial}
              onSubmit={handleUpdate}
              onCancel={() => setEditingMaterial(null)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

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
