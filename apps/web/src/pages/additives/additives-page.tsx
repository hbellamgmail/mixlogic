import type { AdditiveCatalogQueryInput, AdditiveConfigViewModel, AdditiveCreateInput } from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { Beaker, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import type { FilterDimension, FilterState } from "@/components/faceted-filter";
import { FilterBar } from "@/components/filter-bar";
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
import { useAdditives } from "@/hooks/use-additives";
import { AdditiveForm } from "./components/additive-form";

const PAGE_SIZE = 50;

const FILTER_DIMENSIONS: FilterDimension[] = [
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

/* ---- Convert FilterState Sets → sorted arrays for API ---- */
function toFilterValues<T extends string>(values: Set<string> | undefined): T[] | undefined {
  if (!values || values.size === 0) return undefined;
  return Array.from(values).sort() as T[];
}

export function AdditivesPage() {
  const { can } = useAuth();
  const canWrite = can("materials", "write");
  const canDelete = can("materials", "delete");

  // Sheets / dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingAdditive, setEditingAdditive] = useState<AdditiveConfigViewModel | null>(null);
  const [deletingAdditive, setDeletingAdditive] = useState<AdditiveConfigViewModel | null>(null);

  // Submission guards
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
  const statuses = useMemo(() => toFilterValues<"active" | "inactive">(filters.status), [filters.status]);

  const catalogInput = useMemo<AdditiveCatalogQueryInput>(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      statuses,
    }),
    [page, debouncedSearchQuery, statuses],
  );

  const {
    additives,
    allAdditives,
    materials,
    mixes,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isFetching,
    isLoading,
    error,
    addAdditive,
    updateAdditive,
    deleteAdditive,
  } = useAdditives(catalogInput);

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
  const totalAdditives = allAdditives.length;
  const activeCount = allAdditives.filter((a) => a.status === "active").length;
  const linkedToMaterial = allAdditives.filter((a) => a.defaultMaterialId).length;
  const affectsDrumTime = allAdditives.filter((a) => a.affectsDrumTime).length;

  /* ---- Handlers ---- */
  async function handleAdd(values: AdditiveCreateInput) {
    setIsSaving(true);
    try {
      await addAdditive(values);
      setAddOpen(false);
      toast.success("Additive added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add additive.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(values: AdditiveCreateInput) {
    if (!editingAdditive) return;
    setIsSaving(true);
    try {
      await updateAdditive(editingAdditive.id, values);
      setEditingAdditive(null);
      toast.success("Additive updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update additive.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingAdditive) return;
    setIsDeleting(true);
    try {
      await deleteAdditive(deletingAdditive.id);
      setDeletingAdditive(null);
      toast.success("Additive deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete additive.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading additives...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load additives: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Additives</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage mix modifiers — accelerators, retarders, fibers, and more.
            </p>
          </div>
          {canWrite && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Additive
            </Button>
          )}
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total", value: totalAdditives },
            { label: "Active", value: activeCount },
            { label: "Linked to Material", value: linkedToMaterial },
            { label: "Affects Drum Time", value: affectsDrumTime },
          ]}
        />

        {/* Filters */}
        <FilterBar
          dimensions={FILTER_DIMENSIONS}
          filters={filters}
          onFiltersChange={setFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search additives..."
        />

        {/* Empty state */}
        {totalAdditives === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Beaker className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No additives yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add mix modifiers like accelerators, retarders, and fibers.
            </p>
          </Card>
        )}

        {/* Table */}
        {additives.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-card">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden lg:table-cell">Material</TableHead>
                    <TableHead className="hidden sm:table-cell">Dosage</TableHead>
                    <TableHead className="whitespace-nowrap">Price</TableHead>
                    <TableHead className="whitespace-nowrap">Drum Time</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {additives.map((additive) => {
                    const drumBadgeVariant = additive.drumTimeAdjustMin != null && additive.drumTimeAdjustMin < 0
                      ? "success" as const
                      : "warning" as const;
                    return (
                      <TableRow key={additive.id}>
                        <TableCell className="whitespace-nowrap font-medium">{additive.code}</TableCell>
                        <TableCell>
                          <div>{additive.name}</div>
                          <div className="text-xs text-muted-foreground lg:hidden">
                            {additive.defaultMaterialName ?? "No material"}
                          </div>
                        </TableCell>
                        <TableCell className={`hidden lg:table-cell ${additive.defaultMaterialName ? "" : "text-muted-foreground"}`}>
                          {additive.defaultMaterialName ?? "\u2014"}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          {additive.defaultDosage ? (
                            <div>
                              <div>{additive.defaultDosage}</div>
                              <div className="text-xs text-muted-foreground">{additive.unitOfMeasure}</div>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">{additive.unitOfMeasure}</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{additive.priceLabel}</TableCell>
                        <TableCell>
                          {additive.affectsDrumTime ? (
                            <Badge variant={drumBadgeVariant}>{additive.drumTimeLabel ?? "Yes"}</Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusBadgeVariant[additive.status]}>
                            {additive.status === "active" ? "Active" : "Inactive"}
                          </Badge>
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
                                <DropdownMenuItem onClick={() => setEditingAdditive(additive)}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                {canDelete && <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setDeletingAdditive(additive)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination footer */}
            <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-muted-foreground">
                Showing {pageStart}–{pageEnd} of {totalItems} additives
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
        {totalAdditives > 0 && additives.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching additives</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or search query.
            </p>
          </Card>
        )}
      </div>

      {/* Add Additive sheet */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Add Additive</SheetTitle>
            <SheetDescription>Add a new mix modifier to your catalog.</SheetDescription>
          </SheetHeader>
          <AdditiveForm
            materials={materials}
            mixes={mixes}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
            isSubmitting={isSaving}
          />
        </SheetContent>
      </Sheet>

      {/* Edit Additive sheet */}
      <Sheet open={!!editingAdditive} onOpenChange={(open) => { if (!open) setEditingAdditive(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Additive</SheetTitle>
            <SheetDescription>Update additive details.</SheetDescription>
          </SheetHeader>
          {editingAdditive && (
            <AdditiveForm
              key={editingAdditive.id}
              additive={editingAdditive}
              materials={materials}
              mixes={mixes}
              onSubmit={handleUpdate}
              onCancel={() => setEditingAdditive(null)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Delete Additive confirmation */}
      <Dialog open={!!deletingAdditive} onOpenChange={(open) => { if (!open) setDeletingAdditive(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Additive</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingAdditive?.name}</strong> ({deletingAdditive?.code})? This additive will be removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingAdditive(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
