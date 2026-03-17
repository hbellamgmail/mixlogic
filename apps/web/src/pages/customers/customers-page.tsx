import type { CustomerConfigViewModel, CustomerCreateInput } from "@dcop/types";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MoreHorizontal, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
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
import { useCustomers } from "@/hooks/use-customers";
import { CustomerForm } from "./components/customer-form";

type StatusFilter = "all" | "active" | "inactive" | "hold" | "prospect";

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

export function CustomersPage() {
  const { customers, plants, isLoading, error, addCustomer, updateCustomer, deleteCustomer } = useCustomers();

  const [addOpen, setAddOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerConfigViewModel | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<CustomerConfigViewModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = useMemo(() => {
    let result = statusFilter === "all" ? customers : customers.filter((c) => c.status === statusFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          (c.externalId ?? "").toLowerCase().includes(q) ||
          (c.email && c.email.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [customers, statusFilter, searchQuery]);

  const totalCustomers = customers.length;
  const activeCustomers = customers.filter((c) => c.status === "active").length;
  const creditHoldCount = customers.filter((c) => c.creditStatus === "hold").length;
  const codCount = customers.filter((c) => c.creditStatus === "cod_only").length;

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
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Customer
          </Button>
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

        {/* Search + Status filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(["all", "active", "inactive", "hold", "prospect"] as const).map((s) => (
              <Button
                key={s}
                variant={statusFilter === s ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter(s)}
              >
                {s === "all" ? "All" : capitalize(s)}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search customers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Empty state */}
        {filtered.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Users className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">
              {customers.length === 0 ? "No customers yet" : "No matching customers"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {customers.length === 0
                ? "Add your first customer to start managing accounts."
                : "Try a different filter or search term."}
            </p>
          </Card>
        )}

        {/* Table */}
        {filtered.length > 0 && (
          <Card>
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
                {filtered.map((c) => (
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
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingCustomer(c)}>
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
          </Card>
        )}
      </div>

      {/* Add Customer dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Customer</DialogTitle>
            <DialogDescription>Register a new customer account.</DialogDescription>
          </DialogHeader>
          <CustomerForm
            plants={plants}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Customer dialog */}
      <Dialog open={!!editingCustomer} onOpenChange={(open) => { if (!open) setEditingCustomer(null); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Customer</DialogTitle>
            <DialogDescription>Update customer details.</DialogDescription>
          </DialogHeader>
          {editingCustomer && (
            <CustomerForm
              key={editingCustomer.id}
              customer={editingCustomer}
              plants={plants}
              onSubmit={handleUpdate}
              onCancel={() => setEditingCustomer(null)}
            />
          )}
        </DialogContent>
      </Dialog>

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
