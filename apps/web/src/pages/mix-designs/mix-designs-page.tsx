import type { MixConfigViewModel, MixCreateInput } from "@dcop/types";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FlaskConical, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { useMixes } from "@/hooks/use-mixes";
import { MixForm } from "./components/mix-form";

type LineFilter = "all" | "ready_mix" | "asphalt";
type StatusFilter = "all" | "active" | "inactive" | "discontinued";

const statusBadgeVariant = {
  active: "success",
  inactive: "secondary",
  discontinued: "danger",
} as const;

const lineBadgeVariant = {
  ready_mix: "info",
  asphalt: "warning",
} as const;

export function MixDesignsPage() {
  const navigate = useNavigate();
  const { mixes, isLoading, error, addMix, updateMix, deleteMix } = useMixes();

  // Dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingMix, setEditingMix] = useState<MixConfigViewModel | null>(null);
  const [deletingMix, setDeletingMix] = useState<MixConfigViewModel | null>(null);

  // Submission guard
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filters
  const [lineFilter, setLineFilter] = useState<LineFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  /* ---- Filtered mixes ---- */
  const filtered = useMemo(() => {
    let result = mixes;
    if (lineFilter !== "all") {
      result = result.filter((m) => m.businessLine === lineFilter);
    }
    if (statusFilter !== "all") {
      result = result.filter((m) => m.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (m) =>
          m.code.toLowerCase().includes(q) ||
          m.name.toLowerCase().includes(q) ||
          (m.externalId ?? "").toLowerCase().includes(q) ||
          (m.category?.toLowerCase().includes(q) ?? false) ||
          m.specsLabel.toLowerCase().includes(q),
      );
    }
    return result;
  }, [mixes, lineFilter, statusFilter, searchQuery]);

  /* ---- Summary metrics ---- */
  const totalMixes = mixes.length;
  const readyMixCount = mixes.filter((m) => m.businessLine === "ready_mix").length;
  const asphaltCount = mixes.filter((m) => m.businessLine === "asphalt").length;
  const activeCount = mixes.filter((m) => m.status === "active").length;
  const withPrice = mixes.filter((m) => m.listPricePerUnit != null).length;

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
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Mix Design
          </Button>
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(["all", "ready_mix", "asphalt"] as const).map((f) => {
              const labels: Record<string, string> = { all: "All", ready_mix: "Ready Mix", asphalt: "Asphalt" };
              return (
                <Button
                  key={f}
                  variant={lineFilter === f ? "default" : "outline"}
                  size="sm"
                  onClick={() => setLineFilter(f)}
                >
                  {labels[f]}
                </Button>
              );
            })}
            <span className="hidden sm:inline text-border">|</span>
            {(["all", "active", "inactive", "discontinued"] as const).map((s) => {
              const labels: Record<string, string> = { all: "All Status", active: "Active", inactive: "Inactive", discontinued: "Discontinued" };
              return (
                <Button
                  key={s}
                  variant={statusFilter === s ? "default" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter(s)}
                >
                  {labels[s]}
                </Button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search mix designs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Empty state */}
        {mixes.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <FlaskConical className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No mix designs yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add products to your catalog — concrete and asphalt mix designs.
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
                  <TableHead className="hidden sm:table-cell">Specs</TableHead>
                  <TableHead className="whitespace-nowrap">Price</TableHead>
                  <TableHead className="hidden lg:table-cell">Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((mix) => (
                  <TableRow
                    key={mix.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/mix-designs/${mix.id}`)}
                  >
                    <TableCell className="whitespace-nowrap font-medium">
                      {mix.code}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>{mix.name}</span>
                        <Badge variant={lineBadgeVariant[mix.businessLine as keyof typeof lineBadgeVariant] ?? "secondary"} className="text-[10px]">
                          {mix.businessLineLabel}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground sm:hidden">
                        {mix.specsLabel}
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <div className="max-w-[200px] truncate text-sm" title={mix.specsLabel}>{mix.specsLabel}</div>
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
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditingMix(mix)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeletingMix(mix)}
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
        {mixes.length > 0 && filtered.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-muted-foreground">No mix designs match your filters.</p>
          </Card>
        )}
      </div>

      {/* Add Mix dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add Mix Design</DialogTitle>
            <DialogDescription>Add a new mix design to your product catalog.</DialogDescription>
          </DialogHeader>
          <MixForm
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
            isSubmitting={isSaving}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Mix dialog */}
      <Dialog open={!!editingMix} onOpenChange={(open) => { if (!open) setEditingMix(null); }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Mix Design</DialogTitle>
            <DialogDescription>Update mix design details.</DialogDescription>
          </DialogHeader>
          {editingMix && (
            <MixForm
              key={editingMix.id}
              mix={editingMix}
              onSubmit={handleUpdate}
              onCancel={() => setEditingMix(null)}
              isSubmitting={isSaving}
            />
          )}
        </DialogContent>
      </Dialog>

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
