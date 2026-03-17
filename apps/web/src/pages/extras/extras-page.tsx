import type { ExtraConfigViewModel, ExtraCreateInput } from "@dcop/types";
import { useMemo, useState } from "react";
import { CircleDollarSign, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { useExtras } from "@/hooks/use-extras";
import { ExtraForm } from "./components/extra-form";

type TypeFilter = "all" | "surcharge" | "fee" | "service";

const statusBadgeVariant = {
  active: "success",
  inactive: "secondary",
} as const;

const typeBadgeVariant: Record<string, "info" | "warning" | "secondary"> = {
  surcharge: "info",
  fee: "warning",
  service: "secondary",
};

export function ExtrasPage() {
  const { extras, isLoading, error, addExtra, updateExtra, deleteExtra } = useExtras();

  // Dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingExtra, setEditingExtra] = useState<ExtraConfigViewModel | null>(null);
  const [deletingExtra, setDeletingExtra] = useState<ExtraConfigViewModel | null>(null);

  // Submission guard
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filters
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  /* ---- Filtered extras ---- */
  const filtered = useMemo(() => {
    let result = extras;
    if (typeFilter !== "all") {
      result = result.filter((e) => e.extraType === typeFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (e) =>
          e.code.toLowerCase().includes(q) ||
          e.name.toLowerCase().includes(q) ||
          (e.externalId ?? "").toLowerCase().includes(q) ||
          e.extraTypeLabel.toLowerCase().includes(q),
      );
    }
    return result;
  }, [extras, typeFilter, searchQuery]);

  /* ---- Summary metrics ---- */
  const totalExtras = extras.length;
  const surcharges = extras.filter((e) => e.extraType === "surcharge").length;
  const fees = extras.filter((e) => e.extraType === "fee").length;
  const services = extras.filter((e) => e.extraType === "service").length;
  const waivable = extras.filter((e) => e.waivable).length;
  const autoTriggered = extras.filter((e) => e.trigger !== "manual").length;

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
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Extra
          </Button>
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

        {/* Search + Type filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(["all", "surcharge", "fee", "service"] as const).map((t) => {
              const labels: Record<string, string> = { all: "All", surcharge: "Surcharge", fee: "Fee", service: "Service" };
              return (
                <Button
                  key={t}
                  variant={typeFilter === t ? "default" : "outline"}
                  size="sm"
                  onClick={() => setTypeFilter(t)}
                >
                  {labels[t]}
                </Button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search extras..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Empty state */}
        {extras.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <CircleDollarSign className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No extras yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add surcharges, fees, and services that apply to orders.
            </p>
          </Card>
        )}

        {/* Table */}
        {filtered.length > 0 && (
          <div className="overflow-x-auto rounded-lg border bg-card">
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
                {filtered.map((extra) => (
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
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeletingExtra(extra)}
                          >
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
          </div>
        )}

        {/* Filtered empty state */}
        {extras.length > 0 && filtered.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-muted-foreground">No extras match your filters.</p>
          </Card>
        )}
      </div>

      {/* Add Extra dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Extra</DialogTitle>
            <DialogDescription>Add a new surcharge, fee, or service.</DialogDescription>
          </DialogHeader>
          <ExtraForm onSubmit={handleAdd} onCancel={() => setAddOpen(false)} isSubmitting={isSaving} />
        </DialogContent>
      </Dialog>

      {/* Edit Extra dialog */}
      <Dialog open={!!editingExtra} onOpenChange={(open) => { if (!open) setEditingExtra(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Extra</DialogTitle>
            <DialogDescription>Update extra details.</DialogDescription>
          </DialogHeader>
          {editingExtra && (
            <ExtraForm
              key={editingExtra.id}
              extra={editingExtra}
              onSubmit={handleUpdate}
              onCancel={() => setEditingExtra(null)}
              isSubmitting={isSaving}
            />
          )}
        </DialogContent>
      </Dialog>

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
