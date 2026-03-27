import type { DotComplianceStatus, FleetConfigViewModel, TruckCreateInput, TruckStatus, TruckType } from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { MoreHorizontal, Pencil, Plus, Trash2, Truck } from "lucide-react";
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
import { useFleet } from "@/hooks/use-fleet";
import { TruckForm } from "./components/truck-form";

const PAGE_SIZE = 50;

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "status",
    label: "Status",
    options: [
      { value: "at_plant", label: "At Plant" },
      { value: "loading", label: "Loading" },
      { value: "en_route", label: "En Route" },
      { value: "at_site", label: "At Site" },
      { value: "returning", label: "Returning" },
      { value: "idle", label: "Idle" },
      { value: "down", label: "Down" },
    ],
  },
  {
    key: "truckType",
    label: "Truck Type",
    options: [
      { value: "rear_discharge", label: "Rear Discharge" },
      { value: "front_discharge", label: "Front Discharge" },
      { value: "volumetric", label: "Volumetric" },
      { value: "mini_batch", label: "Mini Batch" },
      { value: "pump", label: "Pump" },
      { value: "dump", label: "Dump" },
    ],
  },
];

const statusBadgeVariant = {
  at_plant: "success",
  loading: "warning",
  en_route: "info",
  at_site: "info",
  returning: "info",
  idle: "secondary",
  down: "danger",
} as const;

const pmBadgeVariant = {
  ok: "success",
  due_soon: "warning",
  overdue: "danger",
  unknown: "secondary",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

function renderComplianceBadge(status: DotComplianceStatus) {
  if (status === "expired") return <Badge variant="danger">Exp</Badge>;
  if (status === "expiring_soon") return <Badge variant="warning">Soon</Badge>;
  if (status === "unknown") return <span className="text-muted-foreground">—</span>;
  return <span className="text-xs text-muted-foreground">OK</span>;
}

function toFilterValues<T extends string>(set: Set<string> | undefined): T[] | undefined {
  if (!set || set.size === 0) return undefined;
  return Array.from(set).sort() as T[];
}

export function FleetPage() {
  const { can } = useAuth();
  const canWrite = can("fleet", "write");
  const canDelete = can("fleet", "delete");

  // Sheets / dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingTruck, setEditingTruck] = useState<FleetConfigViewModel | null>(null);
  const [deletingTruck, setDeletingTruck] = useState<FleetConfigViewModel | null>(null);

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

  // Build filter key for page reset
  const filterKey = useMemo(
    () => JSON.stringify({ statuses: toFilterValues(filters.status), truckTypes: toFilterValues(filters.truckType) }),
    [filters.status, filters.truckType],
  );

  // Reset page on filter/search change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearchQuery, filterKey]);

  // Build catalog input for server query
  const catalogInput = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      statuses: toFilterValues<TruckStatus>(filters.status),
      truckTypes: toFilterValues<TruckType>(filters.truckType),
    }),
    [page, debouncedSearchQuery, filters.status, filters.truckType],
  );

  const {
    trucks,
    summary,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isFetching,
    plants,
    drivers,
    isLoading,
    error,
    addTruck,
    updateTruck,
    deleteTruck,
  } = useFleet(catalogInput);

  // Clamp page if it exceeds total after a filter change
  useEffect(() => {
    const maxPage = Math.max(totalPages, 1);
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [page, totalPages]);

  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const pageStart = totalItems === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = totalItems === 0 ? 0 : Math.min(currentPage * PAGE_SIZE, totalItems);

  /* ---- Handlers ---- */
  async function handleAdd(values: TruckCreateInput) {
    setIsSaving(true);
    try {
      await addTruck(values);
      setAddOpen(false);
      toast.success("Truck added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add truck.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(values: TruckCreateInput) {
    if (!editingTruck) return;
    setIsSaving(true);
    try {
      await updateTruck(editingTruck.id, values);
      setEditingTruck(null);
      toast.success("Truck updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update truck.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTruck) return;
    setIsDeleting(true);
    try {
      await deleteTruck(deletingTruck.id);
      setDeletingTruck(null);
      toast.success("Truck deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete truck.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading fleet...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load fleet: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Fleet</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your mixer trucks, pumps, and fleet assets.
            </p>
          </div>
          {canWrite && <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Truck
          </Button>}
        </div>

        {/* Summary metrics (from server) */}
        <MetricCardGrid
          items={[
            { label: "Total", value: summary.total },
            { label: "Active", value: summary.active },
            { label: "Down", value: summary.down },
            { label: "Compliance", value: summary.dotWarnings + summary.regWarnings + summary.insWarnings, detail: `${summary.dotWarnings} DOT · ${summary.regWarnings} Reg · ${summary.insWarnings} Ins` },
            { label: "PM Due", value: summary.pmWarnings },
          ]}
        />

        {/* Filters */}
        <FilterBar
          dimensions={FILTER_DIMENSIONS}
          filters={filters}
          onFiltersChange={setFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search trucks..."
        />

        {/* Empty state — no data at all */}
        {summary.total === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Truck className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No trucks yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first truck to start managing your fleet.
            </p>
          </Card>
        )}

        {/* Fleet table */}
        {trucks.length > 0 && (
          <div className={`overflow-hidden rounded-lg border bg-card${isFetching ? " opacity-60 transition-opacity" : ""}`}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Truck #</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden sm:table-cell">Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden md:table-cell">Drum</TableHead>
                    <TableHead className="hidden sm:table-cell">Home Plant</TableHead>
                    <TableHead className="hidden md:table-cell">Driver</TableHead>
                    <TableHead className="hidden lg:table-cell">DOT</TableHead>
                    <TableHead className="hidden lg:table-cell">Reg</TableHead>
                    <TableHead className="hidden lg:table-cell">Ins</TableHead>
                    <TableHead className="hidden lg:table-cell">PM</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trucks.map((truck) => (
                    <TableRow key={truck.id}>
                      <TableCell className="whitespace-nowrap font-medium">{truck.truckNumber}</TableCell>
                      <TableCell className="text-muted-foreground">{truck.name}</TableCell>
                      <TableCell className="hidden sm:table-cell text-muted-foreground">{truck.truckTypeLabel}</TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant[truck.status]}>
                          {capitalize(truck.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-muted-foreground">
                        {truck.drumCapacityYd > 0 ? truck.drumCapacityYd : "—"}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-muted-foreground">{truck.homePlantName}</TableCell>
                      <TableCell className="hidden md:table-cell text-muted-foreground">
                        {truck.driverName ?? <span className="text-muted-foreground/50">Unassigned</span>}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">{renderComplianceBadge(truck.dotComplianceStatus)}</TableCell>
                      <TableCell className="hidden lg:table-cell">{renderComplianceBadge(truck.registrationComplianceStatus)}</TableCell>
                      <TableCell className="hidden lg:table-cell">{renderComplianceBadge(truck.insuranceComplianceStatus)}</TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {truck.pmStatus === "overdue" ? (
                          <Badge variant={pmBadgeVariant.overdue}>Overdue</Badge>
                        ) : truck.pmStatus === "due_soon" ? (
                          <Badge variant={pmBadgeVariant.due_soon}>Due</Badge>
                        ) : truck.pmStatus === "ok" ? (
                          <span className="text-xs text-muted-foreground">OK</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {canWrite && <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setEditingTruck(truck)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            {canDelete && <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingTruck(truck)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>}
                          </DropdownMenuContent>
                        </DropdownMenu>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Pagination footer */}
            <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-muted-foreground">
                Showing {pageStart}–{pageEnd} of {totalItems} trucks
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
                    disabled={!hasPrevious}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(currentPage + 1)}
                    disabled={!hasNext}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filtered empty state */}
        {summary.total > 0 && totalItems === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching trucks</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or search query.
            </p>
          </Card>
        )}
      </div>

      {/* Add Truck sheet */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Add Truck</SheetTitle>
            <SheetDescription>Register a new truck or fleet asset.</SheetDescription>
          </SheetHeader>
          <TruckForm
            plants={plants}
            drivers={drivers}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Edit Truck sheet */}
      <Sheet open={!!editingTruck} onOpenChange={(open) => { if (!open) setEditingTruck(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Truck</SheetTitle>
            <SheetDescription>Update truck configuration.</SheetDescription>
          </SheetHeader>
          {editingTruck && (
            <TruckForm
              key={editingTruck.id}
              truck={editingTruck}
              plants={plants}
              drivers={drivers}
              onSubmit={handleUpdate}
              onCancel={() => setEditingTruck(null)}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deletingTruck} onOpenChange={(open) => { if (!open) setDeletingTruck(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Truck</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingTruck?.name}</strong> ({deletingTruck?.truckNumber})? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingTruck(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </AppShell>
  );
}
