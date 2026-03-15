import type { WorkerConfigViewModel, WorkerCreateInput } from "@dcop/types";
import { useState } from "react";
import { MoreHorizontal, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { useWorkers } from "@/hooks/use-workers";
import { WorkerForm } from "./components/worker-form";

type WorkerTypeFilter = "all" | "driver" | "maintenance" | "support" | "yard";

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

export function WorkforcePage() {
  const { workers, plants, isLoading, error, addWorker, updateWorker, deleteWorker } = useWorkers();

  const [addOpen, setAddOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<WorkerConfigViewModel | null>(null);
  const [deletingWorker, setDeletingWorker] = useState<WorkerConfigViewModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [typeFilter, setTypeFilter] = useState<WorkerTypeFilter>("all");

  /* ---- Filtered list ---- */
  const filtered = typeFilter === "all" ? workers : workers.filter((w) => w.workerType === typeFilter);

  /* ---- Summary metrics ---- */
  const totalWorkers = workers.length;
  const totalDrivers = workers.filter((w) => w.workerType === "driver").length;
  const otherWorkers = totalWorkers - totalDrivers;
  const hosWarnings = workers.filter((w) => w.hosWarning).length;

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
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Worker
          </Button>
        </div>

        {/* Summary metrics */}
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total</p>
            <p className="mt-1 text-2xl font-semibold">{totalWorkers}</p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Drivers</p>
            <p className="mt-1 text-2xl font-semibold">{totalDrivers}</p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Other Workers</p>
            <p className="mt-1 text-2xl font-semibold">{otherWorkers}</p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">HOS Warnings</p>
            <p className="mt-1 text-2xl font-semibold">{hosWarnings}</p>
          </div>
        </div>

        {/* Type filter */}
        <div className="flex gap-2">
          {(["all", "driver", "maintenance", "support", "yard"] as const).map((t) => (
            <Button
              key={t}
              variant={typeFilter === t ? "default" : "outline"}
              size="sm"
              onClick={() => setTypeFilter(t)}
            >
              {t === "all" ? "All" : capitalize(t)}
            </Button>
          ))}
        </div>

        {/* Empty state */}
        {filtered.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Users className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">
              {workers.length === 0 ? "No workers yet" : "No matching workers"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {workers.length === 0
                ? "Add your first worker to start managing your workforce."
                : "Try a different filter."}
            </p>
          </Card>
        )}

        {/* Workforce table */}
        {filtered.length > 0 && (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Home Plant</TableHead>
                  <TableHead>CDL</TableHead>
                  <TableHead>HOS</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                          {w.initials}
                        </span>
                        <span className="font-medium">{w.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={typeBadgeVariant[w.workerType]}>{w.workerTypeLabel}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{w.homePlantName}</TableCell>
                    <TableCell>
                      {w.workerType === "driver" ? (
                        <Badge variant={cdlBadgeVariant[w.cdlExpiryStatus]}>{cdlLabel[w.cdlExpiryStatus]}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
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
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingWorker(w)}>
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

      {/* Add Worker dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Worker</DialogTitle>
            <DialogDescription>Add a new driver, maintenance, support, or yard worker.</DialogDescription>
          </DialogHeader>
          <WorkerForm
            plants={plants}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Worker dialog */}
      <Dialog open={!!editingWorker} onOpenChange={(open) => { if (!open) setEditingWorker(null); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Worker</DialogTitle>
            <DialogDescription>Update worker details.</DialogDescription>
          </DialogHeader>
          {editingWorker && (
            <WorkerForm
              key={editingWorker.id}
              worker={editingWorker}
              plants={plants}
              onSubmit={handleUpdate}
              onCancel={() => setEditingWorker(null)}
            />
          )}
        </DialogContent>
      </Dialog>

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
