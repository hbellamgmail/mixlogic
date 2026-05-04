import type {
  PriceActivationPreview,
  PriceConfigViewModel,
  PriceCreateInput,
  PriceProductType,
  PriceScope,
  PriceStatus,
} from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { BadgeDollarSign, Plus } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import { FilterBar } from "@/components/filter-bar";
import { MetricCardGrid } from "@/components/metric-card";
import type { FilterDimension, FilterState } from "@/components/faceted-filter";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePricing } from "@/hooks/use-pricing";
import { PriceActivationDialog } from "./components/price-activation-dialog";
import { PricingForm } from "./components/pricing-form";
import { getPricingSubmitError, type PricingSubmitError } from "./components/pricing-submit-error";
import { PriceResolver } from "./components/price-resolver";
import { PricingTable } from "./components/pricing-table";

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "productType",
    label: "Product Type",
    options: [
      { value: "mix", label: "Mix" },
      { value: "additive", label: "Additive" },
      { value: "extra", label: "Extra" },
    ],
  },
  {
    key: "scope",
    label: "Scope",
    options: [
      { value: "base", label: "Base" },
      { value: "area", label: "Area" },
      { value: "plant", label: "Plant" },
      { value: "customer", label: "Customer" },
      { value: "project", label: "Project" },
    ],
  },
  {
    key: "status",
    label: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "draft", label: "Draft" },
    ],
  },
];

const PAGE_SIZE = 50;

function toSortedFilterValues<T extends string>(values: Set<string> | undefined): T[] | undefined {
  if (!values || values.size === 0) return undefined;
  return Array.from(values).sort() as T[];
}

export function PricingPage() {
  const { can } = useAuth();
  const canWrite = can("pricing", "write");
  const canDelete = can("pricing", "delete");

  const [addOpen, setAddOpen] = useState(false);
  const [editingPrice, setEditingPrice] = useState<PriceConfigViewModel | null>(null);
  const [deletingPrice, setDeletingPrice] = useState<PriceConfigViewModel | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [priceSubmitError, setPriceSubmitError] = useState<PricingSubmitError | null>(null);
  const [activationPreview, setActivationPreview] = useState<PriceActivationPreview | null>(null);
  const [pendingValues, setPendingValues] = useState<PriceCreateInput | null>(null);
  const [pendingMode, setPendingMode] = useState<"add" | "edit" | null>(null);
  const [filters, setFilters] = useState<FilterState>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const productTypes = useMemo(
    () => toSortedFilterValues<PriceProductType>(filters.productType),
    [filters.productType],
  );
  const scopes = useMemo(
    () => toSortedFilterValues<PriceScope>(filters.scope),
    [filters.scope],
  );
  const statuses = useMemo(
    () => toSortedFilterValues<PriceStatus>(filters.status),
    [filters.status],
  );
  const filterKey = useMemo(
    () => JSON.stringify({ productTypes, scopes, statuses }),
    [productTypes, scopes, statuses],
  );

  useEffect(() => {
    setPage(1);
  }, [debouncedSearchQuery, filterKey]);

  const catalogInput = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      productTypes,
      scopes,
      statuses,
    }),
    [page, debouncedSearchQuery, productTypes, scopes, statuses],
  );

  const {
    prices,
    summary,
    page: currentPage,
    pageSize,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isLoading,
    isFetchingCatalog,
    error,
    previewActivation,
    createPrice,
    updatePrice,
    deletePrice,
    mixes,
    additives,
    extras,
    areas,
    customers,
    projects,
    plants,
  } = usePricing(catalogInput);

  useEffect(() => {
    const maxPage = Math.max(totalPages, 1);
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [page, totalPages]);

  const pageStart = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const pageEnd = totalItems === 0 ? 0 : pageStart + prices.length - 1;

  function clearActivationFlow() {
    setActivationPreview(null);
    setPendingValues(null);
    setPendingMode(null);
  }

  async function saveAdd(values: PriceCreateInput) {
    setIsSaving(true);
    setPriceSubmitError(null);
    try {
      await createPrice(values);
      clearActivationFlow();
      setAddOpen(false);
      toast.success("Price added.");
    } catch (err) {
      const submitError = getPricingSubmitError(err);
      if (submitError) {
        setPriceSubmitError(submitError);
      } else {
        toast.error(err instanceof Error ? err.message : "Failed to add price.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function saveUpdate(values: PriceCreateInput) {
    if (!editingPrice) return;
    setIsSaving(true);
    setPriceSubmitError(null);
    try {
      await updatePrice(editingPrice.id, values);
      clearActivationFlow();
      setEditingPrice(null);
      toast.success("Price updated.");
    } catch (err) {
      const submitError = getPricingSubmitError(err);
      if (submitError) {
        setPriceSubmitError(submitError);
      } else {
        toast.error(err instanceof Error ? err.message : "Failed to update price.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function prepareActivationSubmit(values: PriceCreateInput, mode: "add" | "edit") {
    setPriceSubmitError(null);
    clearActivationFlow();

    if (values.status !== "active") {
      if (mode === "add") {
        await saveAdd(values);
      } else {
        await saveUpdate(values);
      }
      return;
    }

    try {
      const preview = await previewActivation({
        ...values,
        priceId: mode === "edit" ? editingPrice?.id : undefined,
      });

      if (preview.outcome === "none") {
        if (mode === "add") {
          await saveAdd(values);
        } else {
          await saveUpdate(values);
        }
        return;
      }

      if (preview.outcome === "replaceable") {
        setPendingMode(mode);
        setPendingValues(values);
      }
      setActivationPreview(preview);
    } catch (err) {
      const submitError = getPricingSubmitError(err);
      if (submitError) {
        setPriceSubmitError(submitError);
      } else {
        toast.error(err instanceof Error ? err.message : "Failed to preview price activation.");
      }
    }
  }

  async function handleAdd(values: PriceCreateInput) {
    await prepareActivationSubmit(values, "add");
  }

  async function handleUpdate(values: PriceCreateInput) {
    await prepareActivationSubmit(values, "edit");
  }

  async function handleConfirmReplacement() {
    if (!pendingValues || !pendingMode) return;
    const replacementValues: PriceCreateInput = {
      ...pendingValues,
      replaceExistingActive: true,
    };

    if (pendingMode === "add") {
      await saveAdd(replacementValues);
      return;
    }

    await saveUpdate(replacementValues);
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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Pricing</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage pricing rules, overrides, and effective windows before they are used operationally.
            </p>
          </div>
          {canWrite && (
            <Button
              onClick={() => {
                clearActivationFlow();
                setPriceSubmitError(null);
                setAddOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Price
            </Button>
          )}
        </div>

        <Tabs defaultValue="catalog">
          <TabsList>
            <TabsTrigger value="catalog">Catalog</TabsTrigger>
            <TabsTrigger value="resolver">Resolution Preview</TabsTrigger>
          </TabsList>

          <TabsContent value="catalog">
            <div className="space-y-4">
              <MetricCardGrid
                items={[
                  { label: "Total Rules", value: summary.totalRules },
                  { label: "Active", value: summary.activeRules },
                  { label: "Draft", value: summary.draftRules },
                  { label: "Overrides", value: summary.overrideRules },
                  { label: "Base Rules", value: summary.baseRules },
                  { label: "Waived Fees", value: summary.waivedRules },
                ]}
              />

              <FilterBar
                dimensions={FILTER_DIMENSIONS}
                filters={filters}
                onFiltersChange={setFilters}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search pricing rules..."
              />

              {summary.totalRules === 0 && (
                <Card className="flex flex-col items-center justify-center py-16 text-center">
                  <BadgeDollarSign className="mb-3 h-10 w-10 text-muted-foreground/50" />
                  <p className="text-sm font-medium">No pricing rules configured</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Start with base pricing, then add area, plant, customer, or job overrides as contracts require.
                  </p>
                </Card>
              )}

              {summary.totalRules > 0 && totalItems === 0 && (
                <Card className="flex flex-col items-center justify-center py-12 text-center">
                  <p className="text-sm font-medium">No matching pricing rules</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try a different filter or search term.
                  </p>
                </Card>
              )}

              {totalItems > 0 && (
                <div className="overflow-hidden rounded-lg border bg-card">
                  <div className="overflow-x-auto">
                    <PricingTable
                      prices={prices}
                      showScope
                      canWrite={canWrite}
                      canDelete={canDelete}
                      onEdit={(price) => {
                        clearActivationFlow();
                        setPriceSubmitError(null);
                        setEditingPrice(price);
                      }}
                      onDelete={setDeletingPrice}
                    />
                  </div>
                  <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-sm text-muted-foreground">
                      Showing {pageStart}-{pageEnd} of {totalItems} matching rules
                      {isFetchingCatalog ? " · Updating..." : ""}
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
                          disabled={!hasPrevious || isFetchingCatalog}
                        >
                          Previous
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setPage(currentPage + 1)}
                          disabled={!hasNext || isFetchingCatalog}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="resolver">
            <PriceResolver
              mixes={mixes}
              additives={additives}
              extras={extras}
              areas={areas}
              customers={customers}
              projects={projects}
              plants={plants}
            />
          </TabsContent>
        </Tabs>
      </div>

      <Sheet
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open);
          if (!open) {
            clearActivationFlow();
            setPriceSubmitError(null);
          }
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Add Price</SheetTitle>
            <SheetDescription>
              Create a pricing rule for a product, scope, and effective window.
            </SheetDescription>
          </SheetHeader>
          <PricingForm
            mixes={mixes}
            additives={additives}
            extras={extras}
            areas={areas}
            customers={customers}
            projects={projects}
            plants={plants}
            onSubmit={handleAdd}
            onCancel={() => {
              clearActivationFlow();
              setPriceSubmitError(null);
              setAddOpen(false);
            }}
            isSubmitting={isSaving}
            submitError={addOpen ? priceSubmitError : null}
            onClearSubmitError={() => setPriceSubmitError(null)}
          />
        </SheetContent>
      </Sheet>

      <Sheet
        open={!!editingPrice}
        onOpenChange={(open) => {
          if (!open) {
            clearActivationFlow();
            setEditingPrice(null);
            setPriceSubmitError(null);
          }
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Price</SheetTitle>
            <SheetDescription>
              Update pricing details and effective dates for this rule.
            </SheetDescription>
          </SheetHeader>
          {editingPrice && (
            <PricingForm
              key={editingPrice.id}
              price={editingPrice}
              mixes={mixes}
              additives={additives}
              extras={extras}
              areas={areas}
              customers={customers}
              projects={projects}
              plants={plants}
              onSubmit={handleUpdate}
              onCancel={() => {
                clearActivationFlow();
                setEditingPrice(null);
                setPriceSubmitError(null);
              }}
              isSubmitting={isSaving}
              submitError={editingPrice ? priceSubmitError : null}
              onClearSubmitError={() => setPriceSubmitError(null)}
            />
          )}
        </SheetContent>
      </Sheet>

      <PriceActivationDialog
        preview={activationPreview}
        pendingValues={pendingValues}
        isSubmitting={isSaving}
        onConfirmReplace={handleConfirmReplacement}
        onClose={clearActivationFlow}
      />

      <Dialog open={!!deletingPrice} onOpenChange={(open) => { if (!open) setDeletingPrice(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Price</DialogTitle>
            <DialogDescription>
              Delete the pricing rule for <strong>{deletingPrice?.productName}</strong> at{" "}
              <strong>{deletingPrice?.scopeLabel}</strong> scope?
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
