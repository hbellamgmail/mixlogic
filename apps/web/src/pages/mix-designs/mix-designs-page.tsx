import type { MixCatalogQueryInput, MixConfigViewModel, MixCreateInput, MixStatus } from "@dcop/types";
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
import { useMixes } from "@/hooks/use-mixes";
import { MixForm } from "./components/mix-form";

const PAGE_SIZE = 50;

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "businessLine",
    label: "Business Line",
    options: [
      { value: "ready_mix", label: "Ready Mix" },
      { value: "asphalt", label: "Asphalt" },
    ],
  },
  {
    key: "status",
    label: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
      { value: "discontinued", label: "Discontinued" },
    ],
  },
];

const statusBadgeVariant = {
  active: "success",
  inactive: "secondary",
  discontinued: "danger",
} as const;

const lineBadgeVariant = {
  ready_mix: "info",
  asphalt: "warning",
} as const;

/* ---- Convert FilterState Sets → sorted arrays for API ---- */
function toFilterValues<T extends string>(values: Set<string> | undefined): T[] | undefined {
  if (!values || values.size === 0) return undefined;
  return Array.from(values).sort() as T[];
}

export function MixDesignsPage() {
  const { can } = useAuth();
  const canWrite = can("mix_designs", "write");
  const canDelete = can("mix_designs", "delete");
  const navigate = useNavigate();

  // Sheets / dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingMix, setEditingMix] = useState<MixConfigViewModel | null>(null);
  const [deletingMix, setDeletingMix] = useState<MixConfigViewModel | null>(null);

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
  const businessLines = useMemo(() => toFilterValues<"ready_mix" | "asphalt">(filters.businessLine), [filters.businessLine]);
  const statuses = useMemo(() => toFilterValues<MixStatus>(filters.status), [filters.status]);

  const catalogInput = useMemo<MixCatalogQueryInput>(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      businessLines,
      statuses,
    }),
    [page, debouncedSearchQuery, businessLines, statuses],
  );

  const {
    mixes,
    summary,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isFetching,
    isLoading,
    error,
    addMix,
    updateMix,
    deleteMix,
  } = useMixes(catalogInput);

  // Clamp page when totalPages changes (e.g. after delete reduces pages)
  const currentPage = useMemo(() => Math.min(page, Math.max(totalPages, 1)), [page, totalPages]);
  useEffect(() => {
    if (page > Math.max(totalPages, 1)) {
      setPage(Math.max(totalPages, 1));
    }
  }, [page, totalPages]);

  const pageStart = totalItems === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = totalItems === 0 ? 0 : Math.min(currentPage * PAGE_SIZE, totalItems);

  /* ---- Summary metrics (from unfiltered list) ---- */
  const totalMixes = summary.total;
  const readyMixCount = summary.readyMix;
  const asphaltCount = summary.asphalt;
  const activeCount = summary.active;
  const withPrice = summary.withPrice;

  /* ---- Handlers ---- */
  async function handleAdd(values: MixCreateInput) {
    setIsSaving(true);
    try {
      await addMix(values);
      setAddOpen(false);
      toast.success("Mix design added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add mix design.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(values: MixCreateInput) {
    if (!editingMix) return;
    setIsSaving(true);
    try {
      await updateMix(editingMix.id, values);
      setEditingMix(null);
      toast.success("Mix design updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update mix design.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingMix) return;
    setIsDeleting(true);
    try {
      await deleteMix(deletingMix.id);
      setDeletingMix(null);
      toast.success("Mix design deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete mix design.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading mix designs...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load mix designs: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Mix Designs</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your product catalog — concrete and asphalt mix designs.
            </p>
          </div>
          {canWrite && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Mix Design
            </Button>
          )}
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total", value: totalMixes },
            { label: "Ready Mix", value: readyMixCount },
            { label: "Asphalt", value: asphaltCount },
            { label: "Active", value: activeCount },
            { label: "With Price", value: withPrice },
          ]}
        />

        {/* Filters */}
        <FilterBar
          dimensions={FILTER_DIMENSIONS}
          filters={filters}
          onFiltersChange={setFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search mix designs..."
        />

        {/* Empty state */}
        {totalMixes === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <FlaskConical className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No mix designs yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add products to your catalog — concrete and asphalt mix designs.
            </p>
          </Card>
        )}

        {/* Table */}
        {mixes.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-card">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden sm:table-cell">Specs</TableHead>
                    <TableHead className="whitespace-nowrap">Price</TableHead>
                    <TableHead className="hidden lg:table-cell">Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mixes.map((mix) => (
                    <TableRow
                      key={mix.id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/mix-designs/${mix.id}`)}
                    >
                      <TableCell className="whitespace-nowrap font-medium">
                        {mix.code}
                      </TableCell>
                      <TableCell>
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="min-w-0">{mix.name}</span>
                          <Badge variant={lineBadgeVariant[mix.businessLine as keyof typeof lineBadgeVariant] ?? "secondary"} className="shrink-0 whitespace-nowrap text-xs">
                            {mix.businessLineLabel}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground sm:hidden">
                          {mix.specsLabel}
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <div className="max-w-52 truncate text-sm" title={mix.specsLabel}>{mix.specsLabel}</div>
                        <div className="text-xs text-muted-foreground">{mix.specTypeLabel}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {mix.priceLabel ?? <span className="text-muted-foreground">{"\u2014"}</span>}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">
                        {mix.category ?? "\u2014"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant[mix.status]}>
                          {mix.status === "active" ? "Active" : mix.status === "inactive" ? "Inactive" : "Discontinued"}
                        </Badge>
                      </TableCell>
                      {(canWrite || canDelete) && (
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {canWrite && (
                                <DropdownMenuItem onClick={() => setEditingMix(mix)}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                              )}
                              {canDelete && (
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setDeletingMix(mix)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              )}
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
                Showing {pageStart}–{pageEnd} of {totalItems} mix designs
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
        {totalMixes > 0 && mixes.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching mix designs</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or search query.
            </p>
          </Card>
        )}
      </div>

      {/* Add Mix sheet */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Add Mix Design</SheetTitle>
            <SheetDescription>Add a new mix design to your product catalog.</SheetDescription>
          </SheetHeader>
          <MixForm
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
            isSubmitting={isSaving}
          />
        </SheetContent>
      </Sheet>

      {/* Edit Mix sheet */}
      <Sheet open={!!editingMix} onOpenChange={(open) => { if (!open) setEditingMix(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Mix Design</SheetTitle>
            <SheetDescription>Update mix design details.</SheetDescription>
          </SheetHeader>
          {editingMix && (
            <MixForm
              key={editingMix.id}
              mix={editingMix}
              onSubmit={handleUpdate}
              onCancel={() => setEditingMix(null)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Delete Mix confirmation */}
      <Dialog open={!!deletingMix} onOpenChange={(open) => { if (!open) setDeletingMix(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Mix Design</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingMix?.name}</strong> ({deletingMix?.code})? This will remove the mix from the catalog along with all plant assignments and recipes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingMix(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
