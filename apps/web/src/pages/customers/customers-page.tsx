import type { CustomerCatalogQueryInput, CustomerConfigViewModel, CustomerCreateInput } from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
import { useCustomers } from "@/hooks/use-customers";
import { CustomerForm } from "./components/customer-form";

const PAGE_SIZE = 50;

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "status",
    label: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
      { value: "hold", label: "Hold" },
      { value: "prospect", label: "Prospect" },
    ],
  },
  {
    key: "creditStatus",
    label: "Credit",
    options: [
      { value: "approved", label: "Approved" },
      { value: "cod_only", label: "COD" },
      { value: "hold", label: "Hold" },
      { value: "pending", label: "Pending" },
    ],
  },
];

const statusBadgeVariant = {
  active: "success",
  hold: "warning",
  inactive: "secondary",
  prospect: "info",
} as const;

const creditBadgeVariant = {
  approved: "success",
  cod_only: "info",
  hold: "danger",
  pending: "warning",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

/* ---- Convert FilterState Sets → sorted arrays for API ---- */
function toFilterValues<T extends string>(values: Set<string> | undefined): T[] | undefined {
  if (!values || values.size === 0) return undefined;
  return Array.from(values).sort() as T[];
}

export function CustomersPage() {
  const { can } = useAuth();
  const canWrite = can("customers", "write");
  const canDelete = can("customers", "delete");

  // Sheets / dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerConfigViewModel | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<CustomerConfigViewModel | null>(null);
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
  const statuses = useMemo(() => toFilterValues<"active" | "inactive" | "hold" | "prospect">(filters.status), [filters.status]);
  const creditStatuses = useMemo(() => toFilterValues<"approved" | "cod_only" | "hold" | "pending">(filters.creditStatus), [filters.creditStatus]);

  const catalogInput = useMemo<CustomerCatalogQueryInput>(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      statuses,
      creditStatuses,
    }),
    [page, debouncedSearchQuery, statuses, creditStatuses],
  );

  const {
    customers,
    allCustomers,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isFetching,
    plants,
    isLoading,
    error,
    addCustomer,
    updateCustomer,
    deleteCustomer,
  } = useCustomers(catalogInput);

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
  const totalCustomers = allCustomers.length;
  const activeCustomers = allCustomers.filter((c) => c.status === "active").length;
  const creditHoldCount = allCustomers.filter((c) => c.creditStatus === "hold").length;
  const codCount = allCustomers.filter((c) => c.creditStatus === "cod_only").length;

  /* ---- Handlers ---- */
  async function handleAdd(values: CustomerCreateInput) {
    try {
      await addCustomer(values);
      setAddOpen(false);
      toast.success("Customer added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add customer.");
    }
  }

  async function handleUpdate(values: CustomerCreateInput) {
    if (!editingCustomer) return;
    try {
      await updateCustomer(editingCustomer.id, values);
      setEditingCustomer(null);
      toast.success("Customer updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update customer.");
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCustomer) return;
    setIsDeleting(true);
    try {
      await deleteCustomer(deletingCustomer.id);
      setDeletingCustomer(null);
      toast.success("Customer deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete customer.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading customers...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load customers: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Customers</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage customer accounts, credit, and billing.
            </p>
          </div>
          {canWrite && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Customer
            </Button>
          )}
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total", value: totalCustomers },
            { label: "Active", value: activeCustomers },
            { label: "Credit Hold", value: creditHoldCount },
            { label: "On COD", value: codCount },
          ]}
        />

        {/* Filters */}
        <FilterBar
          dimensions={FILTER_DIMENSIONS}
          filters={filters}
          onFiltersChange={setFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search customers..."
        />

        {/* Empty state */}
        {totalCustomers === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Users className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No customers yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first customer to start managing accounts.
            </p>
          </Card>
        )}

        {/* Table */}
        {customers.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-card">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden sm:table-cell">Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Credit</TableHead>
                    <TableHead className="hidden md:table-cell">Terms</TableHead>
                    <TableHead className="hidden lg:table-cell">Priority</TableHead>
                    <TableHead className="hidden lg:table-cell text-right">YTD Vol</TableHead>
                    <TableHead className="hidden xl:table-cell">Plant</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link to={`/customers/${c.id}`} className="font-medium hover:underline">
                          {c.code}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link to={`/customers/${c.id}`} className="hover:underline">
                          {c.name}
                        </Link>
                        {c.dba && <span className="ml-1 text-xs text-muted-foreground">({c.dba})</span>}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-muted-foreground">{c.customerTypeLabel}</TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant[c.status]}>{capitalize(c.status)}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={creditBadgeVariant[c.creditStatus]}>
                          {c.creditStatus === "cod_only" ? "COD" : capitalize(c.creditStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-muted-foreground">{c.paymentTermsLabel}</TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">{c.priorityTierLabel}</TableCell>
                      <TableCell className="hidden lg:table-cell text-right text-muted-foreground">
                        {c.ytdVolumeYd > 0 ? `${c.ytdVolumeYd.toLocaleString()}` : "\u2014"}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-muted-foreground">
                        {c.defaultPlantName ?? "\u2014"}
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
                              <DropdownMenuItem onClick={() => setEditingCustomer(c)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              {canDelete && <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingCustomer(c)}>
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
                Showing {pageStart}–{pageEnd} of {totalItems} customers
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
        {totalCustomers > 0 && customers.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching customers</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or search query.
            </p>
          </Card>
        )}
      </div>

      {/* Add Customer sheet */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Add Customer</SheetTitle>
            <SheetDescription>Register a new customer account.</SheetDescription>
          </SheetHeader>
          <CustomerForm
            plants={plants}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Edit Customer sheet */}
      <Sheet open={!!editingCustomer} onOpenChange={(open) => { if (!open) setEditingCustomer(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Edit Customer</SheetTitle>
            <SheetDescription>Update customer details.</SheetDescription>
          </SheetHeader>
          {editingCustomer && (
            <CustomerForm
              key={editingCustomer.id}
              customer={editingCustomer}
              plants={plants}
              onSubmit={handleUpdate}
              onCancel={() => setEditingCustomer(null)}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deletingCustomer} onOpenChange={(open) => { if (!open) setDeletingCustomer(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Customer</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingCustomer?.name}</strong> ({deletingCustomer?.code})? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingCustomer(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
