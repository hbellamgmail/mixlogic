import type { ExtraCatalogQueryInput, ExtraConfigViewModel, ExtraCreateInput } from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { CircleDollarSign, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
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
import { useExtras } from "@/hooks/use-extras";
import { ExtraForm } from "./components/extra-form";

const PAGE_SIZE = 50;

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "extraType",
    label: "Type",
    options: [
      { value: "surcharge", label: "Surcharge" },
      { value: "fee", label: "Fee" },
      { value: "service", label: "Service" },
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

const typeBadgeVariant: Record<string, "info" | "warning" | "secondary"> = {
  surcharge: "info",
  fee: "warning",
  service: "secondary",
};

/* ---- Convert FilterState Sets → sorted arrays for API ---- */
function toFilterValues<T extends string>(values: Set<string> | undefined): T[] | undefined {
  if (!values || values.size === 0) return undefined;
  return Array.from(values).sort() as T[];
}

export function ExtrasPage() {
  const { can } = useAuth();
  const canWrite = can("pricing", "write");
  const canDelete = can("pricing", "delete");

  // Sheets / dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingExtra, setEditingExtra] = useState<ExtraConfigViewModel | null>(null);
  const [deletingExtra, setDeletingExtra] = useState<ExtraConfigViewModel | null>(null);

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
  const extraTypes = useMemo(() => toFilterValues<"surcharge" | "fee" | "service">(filters.extraType), [filters.extraType]);
  const statuses = useMemo(() => toFilterValues<"active" | "inactive">(filters.status), [filters.status]);

  const catalogInput = useMemo<ExtraCatalogQueryInput>(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      extraTypes,
      statuses,
    }),
    [page, debouncedSearchQuery, extraTypes, statuses],
  );

  const {
    extras,
    allExtras,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isFetching,
    isLoading,
    error,
    addExtra,
    updateExtra,
    deleteExtra,
  } = useExtras(catalogInput);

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
  const totalExtras = allExtras.length;
  const surcharges = allExtras.filter((e) => e.extraType === "surcharge").length;
  const fees = allExtras.filter((e) => e.extraType === "fee").length;
  const services = allExtras.filter((e) => e.extraType === "service").length;
  const waivable = allExtras.filter((e) => e.waivable).length;
  const autoTriggered = allExtras.filter((e) => e.trigger !== "manual").length;

  /* ---- Handlers ---- */
  async function handleAdd(values: ExtraCreateInput) {
    setIsSaving(true);
    try {
      await addExtra(values);
      setAddOpen(false);
      toast.success("Extra added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add extra.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(values: ExtraCreateInput) {
    if (!editingExtra) return;
    setIsSaving(true);
    try {
      await updateExtra(editingExtra.id, values);
      setEditingExtra(null);
      toast.success("Extra updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update extra.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingExtra) return;
    setIsDeleting(true);
    try {
      await deleteExtra(deletingExtra.id);
      setDeletingExtra(null);
      toast.success("Extra deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete extra.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading extras...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load extras: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Extras</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage surcharges, fees, and services applied to orders.
            </p>
          </div>
          {canWrite && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Extra
            </Button>
          )}
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total", value: totalExtras },
            { label: "Surcharges", value: surcharges },
            { label: "Fees", value: fees },
            { label: "Services", value: services },
            { label: "Waivable", value: waivable },
            { label: "Auto-Triggered", value: autoTriggered },
          ]}
        />

        {/* Filters */}
        <FilterBar
          dimensions={FILTER_DIMENSIONS}
          filters={filters}
          onFiltersChange={setFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search extras..."
        />

        {/* Empty state */}
        {totalExtras === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <CircleDollarSign className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No extras yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add surcharges, fees, and services that apply to orders.
            </p>
          </Card>
        )}

        {/* Table */}
        {extras.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-card">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Calculation</TableHead>
                    <TableHead className="hidden sm:table-cell">Trigger</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {extras.map((extra) => (
                    <TableRow key={extra.id}>
                      <TableCell className="whitespace-nowrap font-medium">{extra.code}</TableCell>
                      <TableCell>
                        <div>{extra.name}</div>
                        <div className="text-xs text-muted-foreground sm:hidden">
                          {extra.triggerLabel}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={typeBadgeVariant[extra.extraType] ?? "secondary"}>
                          {extra.extraTypeLabel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div>{extra.calcRateLabel}</div>
                        <div className="text-xs text-muted-foreground">{extra.calcMethodLabel}</div>
                        {extra.calcThresholdLabel && (
                          <div className="text-xs text-muted-foreground">{extra.calcThresholdLabel}</div>
                        )}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <div>{extra.triggerLabel}</div>
                        {extra.appliesScheduleLabel && (
                          <div className="text-xs text-muted-foreground">{extra.appliesScheduleLabel}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant[extra.status]}>
                          {extra.status === "active" ? "Active" : "Inactive"}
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
                              <DropdownMenuItem onClick={() => setEditingExtra(extra)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              {canDelete && <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setDeletingExtra(extra)}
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
                Showing {pageStart}–{pageEnd} of {totalItems} extras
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
        {totalExtras > 0 && extras.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching extras</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or search query.
            </p>
          </Card>
        )}
      </div>

      {/* Add Extra sheet */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Add Extra</SheetTitle>
            <SheetDescription>Add a new surcharge, fee, or service.</SheetDescription>
          </SheetHeader>
          <ExtraForm onSubmit={handleAdd} onCancel={() => setAddOpen(false)} isSubmitting={isSaving} />
        </SheetContent>
      </Sheet>

      {/* Edit Extra sheet */}
      <Sheet open={!!editingExtra} onOpenChange={(open) => { if (!open) setEditingExtra(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Extra</SheetTitle>
            <SheetDescription>Update extra details.</SheetDescription>
          </SheetHeader>
          {editingExtra && (
            <ExtraForm
              key={editingExtra.id}
              extra={editingExtra}
              onSubmit={handleUpdate}
              onCancel={() => setEditingExtra(null)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Delete Extra confirmation */}
      <Dialog open={!!deletingExtra} onOpenChange={(open) => { if (!open) setDeletingExtra(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Extra</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingExtra?.name}</strong> ({deletingExtra?.code})? This extra will be removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingExtra(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
