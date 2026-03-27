import type { WorkerCatalogQueryInput, WorkerConfigViewModel, WorkerCreateInput } from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { MoreHorizontal, Pencil, Plus, Trash2, Users } from "lucide-react";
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
import { useWorkers } from "@/hooks/use-workers";
import { WorkerForm } from "./components/worker-form";

const PAGE_SIZE = 50;

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "workerType",
    label: "Type",
    options: [
      { value: "driver", label: "Driver" },
      { value: "maintenance", label: "Maintenance" },
      { value: "support", label: "Support" },
      { value: "yard", label: "Yard" },
    ],
  },
  {
    key: "status",
    label: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
      { value: "on_leave", label: "On Leave" },
    ],
  },
];

const statusBadgeVariant = {
  active: "success",
  inactive: "secondary",
  on_leave: "warning",
} as const;

const typeBadgeVariant = {
  driver: "info",
  maintenance: "secondary",
  support: "secondary",
  yard: "secondary",
} as const;

const cdlBadgeVariant = {
  current: "success",
  expiring_soon: "warning",
  expired: "danger",
  none: "secondary",
} as const;

const cdlLabel = {
  current: "Current",
  expiring_soon: "Expiring Soon",
  expired: "Expired",
  none: "N/A",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

/* ---- Convert FilterState Sets → sorted arrays for API ---- */
function toFilterValues<T extends string>(values: Set<string> | undefined): T[] | undefined {
  if (!values || values.size === 0) return undefined;
  return Array.from(values).sort() as T[];
}

export function WorkforcePage() {
  const { can } = useAuth();
  const canWrite = can("drivers", "write");
  const canDelete = can("drivers", "delete");

  // Sheets / dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<WorkerConfigViewModel | null>(null);
  const [deletingWorker, setDeletingWorker] = useState<WorkerConfigViewModel | null>(null);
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
  const workerTypes = useMemo(() => toFilterValues<"driver" | "maintenance" | "support" | "yard">(filters.workerType), [filters.workerType]);
  const statuses = useMemo(() => toFilterValues<"active" | "inactive" | "on_leave">(filters.status), [filters.status]);

  const catalogInput = useMemo<WorkerCatalogQueryInput>(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      workerTypes,
      statuses,
    }),
    [page, debouncedSearchQuery, workerTypes, statuses],
  );

  const {
    workers,
    allWorkers,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isFetching,
    plants,
    isLoading,
    error,
    addWorker,
    updateWorker,
    deleteWorker,
  } = useWorkers(catalogInput);

  // Clamp page when totalPages changes
  const currentPage = useMemo(() => Math.min(page, Math.max(totalPages, 1)), [page, totalPages]);
  useEffect(() => {
    if (page > Math.max(totalPages, 1)) {
      setPage(Math.max(totalPages, 1));
    }
  }, [page, totalPages]);

  const pageStart = totalItems === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = totalItems === 0 ? 0 : Math.min(currentPage * PAGE_SIZE, totalItems);

  /* ---- Summary metrics ---- */
  const totalWorkers = allWorkers.length;
  const totalDrivers = allWorkers.filter((w) => w.workerType === "driver").length;
  const otherWorkers = totalWorkers - totalDrivers;
  const hosWarnings = allWorkers.filter((w) => w.hosWarning).length;

  /* ---- Handlers ---- */
  async function handleAdd(values: WorkerCreateInput) {
    try {
      await addWorker(values);
      setAddOpen(false);
      toast.success("Worker added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add worker.");
    }
  }

  async function handleUpdate(values: WorkerCreateInput) {
    if (!editingWorker) return;
    try {
      await updateWorker(editingWorker.id, values);
      setEditingWorker(null);
      toast.success("Worker updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update worker.");
    }
  }

  async function handleConfirmDelete() {
    if (!deletingWorker) return;
    setIsDeleting(true);
    try {
      await deleteWorker(deletingWorker.id);
      setDeletingWorker(null);
      toast.success("Worker deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete worker.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading workforce...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load workforce: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Workforce</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage drivers, maintenance, support, and yard workers.
            </p>
          </div>
          {canWrite && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Worker
            </Button>
          )}
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total", value: totalWorkers },
            { label: "Drivers", value: totalDrivers },
            { label: "Other Workers", value: otherWorkers },
            { label: "HOS Warnings", value: hosWarnings },
          ]}
        />

        {/* Filters */}
        <FilterBar
          dimensions={FILTER_DIMENSIONS}
          filters={filters}
          onFiltersChange={setFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search workers..."
        />

        {/* Empty state */}
        {totalWorkers === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Users className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No workers yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first worker to start managing your workforce.
            </p>
          </Card>
        )}

        {/* Workforce table */}
        {workers.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-card">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="hidden sm:table-cell">Home Plant</TableHead>
                    <TableHead className="hidden md:table-cell">CDL</TableHead>
                    <TableHead className="hidden md:table-cell">HOS</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {workers.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                            {w.initials}
                          </span>
                          <div>
                            <span className="font-medium">{w.name}</span>
                            <div className="text-xs text-muted-foreground sm:hidden">{w.homePlantName}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={typeBadgeVariant[w.workerType]}>{w.workerTypeLabel}</Badge>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-muted-foreground">{w.homePlantName}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        {w.workerType === "driver" ? (
                          <Badge variant={cdlBadgeVariant[w.cdlExpiryStatus]}>{cdlLabel[w.cdlExpiryStatus]}</Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {w.workerType === "driver" && w.hoursUsedToday != null && w.hoursDailyLimit != null ? (
                          <span className={w.hosWarning ? "font-medium text-destructive" : "text-muted-foreground"}>
                            {w.hoursUsedToday.toFixed(1)} / {w.hoursDailyLimit}
                          </span>
                        ) : w.workerType === "driver" && w.hoursDailyLimit != null ? (
                          <span className="text-muted-foreground">— / {w.hoursDailyLimit}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant[w.status]}>{capitalize(w.status)}</Badge>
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
                              <DropdownMenuItem onClick={() => setEditingWorker(w)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              {canDelete && <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingWorker(w)}>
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
                Showing {pageStart}–{pageEnd} of {totalItems} workers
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
        {totalWorkers > 0 && workers.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching workers</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or search query.
            </p>
          </Card>
        )}
      </div>

      {/* Add Worker sheet */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Add Worker</SheetTitle>
            <SheetDescription>Add a new driver, maintenance, support, or yard worker.</SheetDescription>
          </SheetHeader>
          <WorkerForm
            plants={plants}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Edit Worker sheet */}
      <Sheet open={!!editingWorker} onOpenChange={(open) => { if (!open) setEditingWorker(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Edit Worker</SheetTitle>
            <SheetDescription>Update worker details.</SheetDescription>
          </SheetHeader>
          {editingWorker && (
            <WorkerForm
              key={editingWorker.id}
              worker={editingWorker}
              plants={plants}
              onSubmit={handleUpdate}
              onCancel={() => setEditingWorker(null)}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deletingWorker} onOpenChange={(open) => { if (!open) setDeletingWorker(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Worker</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingWorker?.name}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingWorker(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
