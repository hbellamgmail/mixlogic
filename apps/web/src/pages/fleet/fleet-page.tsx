import type { DotComplianceStatus, FleetConfigViewModel, TruckCreateInput } from "@dcop/types";
import { useMemo, useState } from "react";
import { MoreHorizontal, Pencil, Plus, Search, Trash2, Truck } from "lucide-react";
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
import { useFleet } from "@/hooks/use-fleet";
import { TruckForm } from "./components/truck-form";

type StatusFilter = "all" | "at_plant" | "loading" | "en_route" | "at_site" | "returning" | "idle" | "down";

const statusBadgeVariant = {
  at_plant: "success",
  loading: "warning",
  en_route: "info",
  at_site: "info",
  returning: "info",
  idle: "secondary",
  down: "danger",
} as const;

const complianceBadgeVariant = {
  current: "success",
  expiring_soon: "warning",
  expired: "danger",
  unknown: "secondary",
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

export function FleetPage() {
  const { trucks, plants, drivers, isLoading, error, addTruck, updateTruck, deleteTruck } = useFleet();

  const [addOpen, setAddOpen] = useState(false);
  const [editingTruck, setEditingTruck] = useState<FleetConfigViewModel | null>(null);
  const [deletingTruck, setDeletingTruck] = useState<FleetConfigViewModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  /* ---- Filtered & searched list ---- */
  const filtered = useMemo(() => {
    let result = statusFilter === "all" ? trucks : trucks.filter((t) => t.status === statusFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (t) =>
          t.truckNumber.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          (t.vin && t.vin.toLowerCase().includes(q)) ||
          (t.driverName && t.driverName.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [trucks, statusFilter, searchQuery]);

  /* ---- Summary metrics ---- */
  const totalTrucks = trucks.length;
  const activeTrucks = trucks.filter((t) => ["en_route", "loading", "at_site", "at_plant", "returning"].includes(t.status)).length;
  const downTrucks = trucks.filter((t) => t.status === "down").length;
  const dotWarnings = trucks.filter((t) => t.dotComplianceStatus === "expired" || t.dotComplianceStatus === "expiring_soon").length;
  const regWarnings = trucks.filter((t) => t.registrationComplianceStatus === "expired" || t.registrationComplianceStatus === "expiring_soon").length;
  const insWarnings = trucks.filter((t) => t.insuranceComplianceStatus === "expired" || t.insuranceComplianceStatus === "expiring_soon").length;
  const pmWarnings = trucks.filter((t) => t.pmStatus === "overdue" || t.pmStatus === "due_soon").length;

  /* ---- Handlers ---- */
  async function handleAdd(values: TruckCreateInput) {
    try {
      await addTruck(values);
      setAddOpen(false);
      toast.success("Truck added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add truck.");
    }
  }

  async function handleUpdate(values: TruckCreateInput) {
    if (!editingTruck) return;
    try {
      await updateTruck(editingTruck.id, values);
      setEditingTruck(null);
      toast.success("Truck updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update truck.");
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
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Truck
          </Button>
        </div>

        {/* Summary metrics */}
        <div className="grid gap-4 sm:grid-cols-5">
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total</p>
            <p className="mt-1 text-2xl font-semibold">{totalTrucks}</p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Active</p>
            <p className="mt-1 text-2xl font-semibold">{activeTrucks}</p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Down</p>
            <p className="mt-1 text-2xl font-semibold">{downTrucks}</p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Compliance</p>
            <p className="mt-1 text-2xl font-semibold">{dotWarnings + regWarnings + insWarnings}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {dotWarnings} DOT · {regWarnings} Reg · {insWarnings} Ins
            </p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">PM Due</p>
            <p className="mt-1 text-2xl font-semibold">{pmWarnings}</p>
          </div>
        </div>

        {/* Search + Status filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(["all", "at_plant", "loading", "en_route", "at_site", "returning", "idle", "down"] as const).map((s) => (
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
              placeholder="Search trucks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Empty state */}
        {filtered.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Truck className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">
              {trucks.length === 0 ? "No trucks yet" : "No matching trucks"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {trucks.length === 0
                ? "Add your first truck to start managing your fleet."
                : "Try a different filter or search term."}
            </p>
          </Card>
        )}

        {/* Fleet table */}
        {filtered.length > 0 && (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Truck #</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Drum</TableHead>
                  <TableHead>Home Plant</TableHead>
                  <TableHead>Driver</TableHead>
                  <TableHead>DOT</TableHead>
                  <TableHead>Reg</TableHead>
                  <TableHead>Ins</TableHead>
                  <TableHead>PM</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((truck) => (
                  <TableRow key={truck.id}>
                    <TableCell className="font-medium">{truck.truckNumber}</TableCell>
                    <TableCell className="text-muted-foreground">{truck.name}</TableCell>
                    <TableCell className="text-muted-foreground">{truck.truckTypeLabel}</TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant[truck.status]}>
                        {capitalize(truck.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {truck.drumCapacityYd > 0 ? truck.drumCapacityYd : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{truck.homePlantName}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {truck.driverName ?? <span className="text-muted-foreground/50">Unassigned</span>}
                    </TableCell>
                    <TableCell>{renderComplianceBadge(truck.dotComplianceStatus)}</TableCell>
                    <TableCell>{renderComplianceBadge(truck.registrationComplianceStatus)}</TableCell>
                    <TableCell>{renderComplianceBadge(truck.insuranceComplianceStatus)}</TableCell>
                    <TableCell>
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
                      <DropdownMenu>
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
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingTruck(truck)}>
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

      {/* Add Truck dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Truck</DialogTitle>
            <DialogDescription>Register a new truck or fleet asset.</DialogDescription>
          </DialogHeader>
          <TruckForm
            plants={plants}
            drivers={drivers}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Truck dialog */}
      <Dialog open={!!editingTruck} onOpenChange={(open) => { if (!open) setEditingTruck(null); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Truck</DialogTitle>
            <DialogDescription>Update truck configuration.</DialogDescription>
          </DialogHeader>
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
        </DialogContent>
      </Dialog>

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
