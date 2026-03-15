import type { FleetConfigViewModel, TruckCreateInput } from "@dcop/types";
import { useState } from "react";
import { Pencil, Plus, Trash2, Truck } from "lucide-react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useFleet } from "@/hooks/use-fleet";
import { usePlants } from "@/hooks/use-plants";
import { TruckForm } from "./components/truck-form";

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
} as const;

const complianceLabel = {
  current: "Current",
  expiring_soon: "Expiring Soon",
  expired: "Expired",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

export function FleetPage() {
  const { trucks, isLoading: fleetLoading, error: fleetError, addTruck, updateTruck, deleteTruck } = useFleet();
  const { plants, isLoading: plantsLoading, error: plantsError } = usePlants();

  const isLoading = fleetLoading || plantsLoading;
  const error = fleetError || plantsError;

  const [addOpen, setAddOpen] = useState(false);
  const [editingTruck, setEditingTruck] = useState<FleetConfigViewModel | null>(null);
  const [deletingTruck, setDeletingTruck] = useState<FleetConfigViewModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  /* ---- Summary metrics ---- */
  const totalTrucks = trucks.length;
  const activeTrucks = trucks.filter((t) => ["en_route", "loading", "at_site", "at_plant", "returning"].includes(t.status)).length;
  const downTrucks = trucks.filter((t) => t.status === "down").length;
  const complianceWarnings = trucks.filter((t) => t.dotComplianceStatus !== "current").length;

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
        <div className="grid gap-4 sm:grid-cols-4">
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
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Compliance Warnings</p>
            <p className="mt-1 text-2xl font-semibold">{complianceWarnings}</p>
          </div>
        </div>

        {/* Empty state */}
        {trucks.length === 0 && (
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
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Truck #</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Drum (yd)</TableHead>
                  <TableHead>Home Plant</TableHead>
                  <TableHead>Assignment</TableHead>
                  <TableHead>Compliance</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {trucks.map((truck) => (
                  <TableRow key={truck.id}>
                    <TableCell className="font-medium">{truck.truckNumber}</TableCell>
                    <TableCell className="text-muted-foreground">{truck.name}</TableCell>
                    <TableCell className="text-muted-foreground">{truck.truckTypeLabel}</TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant[truck.status]}>
                        {capitalize(truck.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{truck.drumCapacityYd}</TableCell>
                    <TableCell className="text-muted-foreground">{truck.homePlantName}</TableCell>
                    <TableCell className="text-muted-foreground">{capitalize(truck.assignmentType)}</TableCell>
                    <TableCell>
                      <Badge variant={complianceBadgeVariant[truck.dotComplianceStatus]}>
                        {complianceLabel[truck.dotComplianceStatus]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingTruck(truck)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => setDeletingTruck(truck)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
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
              onSubmit={handleUpdate}
              onCancel={() => setEditingTruck(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Truck confirmation */}
      <Dialog open={!!deletingTruck} onOpenChange={(open) => { if (!open) setDeletingTruck(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Truck</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingTruck?.name}</strong> ({deletingTruck?.truckNumber})? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDeletingTruck(null)} disabled={isDeleting}>Cancel</Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete Truck"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
