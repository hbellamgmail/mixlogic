import type { PriceConfigViewModel, PriceCreateInput, PriceScope } from "@dcop/types";
import { useMemo, useState } from "react";
import { BadgeDollarSign, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { MetricCardGrid } from "@/components/metric-card";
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
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { usePricing } from "@/hooks/use-pricing";
import { PricingForm } from "./components/pricing-form";
import { PricingTable } from "./components/pricing-table";
import { PriceResolver } from "./components/price-resolver";

/* ------------------------------------------------------------------ */
/*  Filter types                                                       */
/* ------------------------------------------------------------------ */

type ProductTypeFilter = "all" | "mix" | "additive" | "extra";
type ScopeFilter = "all" | PriceScope;

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function PricingPage() {
  const {
    prices, isLoading, error,
    createPrice, updatePrice, deletePrice,
    mixes, additives, extras, customers, jobs, plants,
  } = usePricing();

  // Sheet / Dialog state
  const [addOpen, setAddOpen] = useState(false);
  const [editingPrice, setEditingPrice] = useState<PriceConfigViewModel | null>(null);
  const [deletingPrice, setDeletingPrice] = useState<PriceConfigViewModel | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filters
  const [productTypeFilter, setProductTypeFilter] = useState<ProductTypeFilter>("all");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  /* ---- Filtered prices ---- */
  const filtered = useMemo(() => {
    let result = prices;
    if (productTypeFilter !== "all") {
      result = result.filter((p) => p.productType === productTypeFilter);
    }
    if (scopeFilter !== "all") {
      result = result.filter((p) => p.scope === scopeFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.productName.toLowerCase().includes(q) ||
          (p.scopeEntityName ?? "").toLowerCase().includes(q) ||
          (p.notes ?? "").toLowerCase().includes(q),
      );
    }
    return result;
  }, [prices, productTypeFilter, scopeFilter, searchQuery]);

  /* ---- Summary metrics ---- */
  const total = prices.length;
  const active = prices.filter((p) => p.status === "active").length;
  const draft = prices.filter((p) => p.status === "draft").length;
  const basePrices = prices.filter((p) => p.scope === "base").length;
  const customerOverrides = prices.filter((p) => p.scope === "customer").length;
  const jobOverrides = prices.filter((p) => p.scope === "job").length;

  /* ---- Handlers ---- */
  async function handleAdd(values: PriceCreateInput) {
    setIsSaving(true);
    try {
      await createPrice(values);
      setAddOpen(false);
      toast.success("Price added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add price.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(values: PriceCreateInput) {
    if (!editingPrice) return;
    setIsSaving(true);
    try {
      await updatePrice(editingPrice.id, values);
      setEditingPrice(null);
      toast.success("Price updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update price.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingPrice) return;
    setIsDeleting(true);
    try {
      await deletePrice(deletingPrice.id);
      setDeletingPrice(null);
      toast.success("Price deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete price.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading pricing...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load pricing: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Pricing</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage prices across all product types and scopes.
            </p>
          </div>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Price
          </Button>
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total", value: total },
            { label: "Active", value: active },
            { label: "Draft", value: draft },
            { label: "Base", value: basePrices },
            { label: "Customer", value: customerOverrides },
            { label: "Job", value: jobOverrides },
          ]}
        />

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(["all", "mix", "additive", "extra"] as const).map((t) => {
              const labels: Record<string, string> = { all: "All Types", mix: "Mix", additive: "Additive", extra: "Extra" };
              return (
                <Button
                  key={t}
                  variant={productTypeFilter === t ? "default" : "outline"}
                  size="sm"
                  onClick={() => setProductTypeFilter(t)}
                >
                  {labels[t]}
                </Button>
              );
            })}
            <span className="mx-1 border-l" />
            {(["all", "base", "plant", "customer", "job"] as const).map((s) => {
              const labels: Record<string, string> = { all: "All Scopes", base: "Base", plant: "Plant", customer: "Customer", job: "Job" };
              return (
                <Button
                  key={s}
                  variant={scopeFilter === s ? "default" : "outline"}
                  size="sm"
                  onClick={() => setScopeFilter(s)}
                >
                  {labels[s]}
                </Button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search pricing..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Empty state */}
        {prices.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <BadgeDollarSign className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No prices configured</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add base prices for mixes, additives, and extras, then override per customer or job.
            </p>
          </Card>
        )}

        {/* Table */}
        {filtered.length > 0 && (
          <div className="overflow-x-auto rounded-lg border bg-card">
            <PricingTable
              prices={filtered}
              showScope
              onEdit={setEditingPrice}
              onDelete={setDeletingPrice}
            />
          </div>
        )}

        {/* Filtered empty state */}
        {prices.length > 0 && filtered.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-muted-foreground">No prices match your filters.</p>
          </Card>
        )}

        {/* Price Resolver */}
        <PriceResolver
          mixes={mixes}
          additives={additives}
          extras={extras}
          customers={customers}
          jobs={jobs}
          plants={plants}
        />
      </div>

      {/* Add Price sheet */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Add Price</SheetTitle>
            <SheetDescription>Configure a new price for a product at a specific scope.</SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            <PricingForm
              mixes={mixes}
              additives={additives}
              extras={extras}
              customers={customers}
              jobs={jobs}
              plants={plants}
              onSubmit={handleAdd}
              onCancel={() => setAddOpen(false)}
              isSubmitting={isSaving}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Edit Price sheet */}
      <Sheet open={!!editingPrice} onOpenChange={(open) => { if (!open) setEditingPrice(null); }}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Edit Price</SheetTitle>
            <SheetDescription>Update pricing details.</SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            {editingPrice && (
              <PricingForm
                key={editingPrice.id}
                price={editingPrice}
                mixes={mixes}
                additives={additives}
                extras={extras}
                customers={customers}
                jobs={jobs}
                plants={plants}
                onSubmit={handleUpdate}
                onCancel={() => setEditingPrice(null)}
                isSubmitting={isSaving}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete confirmation */}
      <Dialog open={!!deletingPrice} onOpenChange={(open) => { if (!open) setDeletingPrice(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Price</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the price for <strong>{deletingPrice?.productName}</strong> at{" "}
              <strong>{deletingPrice?.scopeLabel}</strong> scope? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingPrice(null)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
