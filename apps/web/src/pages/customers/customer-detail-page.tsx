import type {
  CustomerCreateInput,
  ProjectConfigViewModel,
  PriceActivationPreview,
  PriceConfigViewModel,
  PriceCreateInput,
} from "@dcop/types";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Plus } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCustomerDetail } from "@/hooks/use-customer-detail";
import { usePricingByCustomer } from "@/hooks/use-pricing";
import { CustomerForm } from "./components/customer-form";
import { PriceActivationDialog } from "@/pages/pricing/components/price-activation-dialog";
import { PricingForm } from "@/pages/pricing/components/pricing-form";
import { getPricingSubmitError, type PricingSubmitError } from "@/pages/pricing/components/pricing-submit-error";
import { PricingTable } from "@/pages/pricing/components/pricing-table";
import { formatCurrency } from "@/lib/format";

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

const projectStatusBadgeVariant = {
  active: "success",
  completed: "secondary",
  on_hold: "warning",
  cancelled: "danger",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}

export function CustomerDetailPage() {
  const { id } = useParams();
  const customerId = id ?? "";

  const {
    customer,
    projects,
    plants,
    isLoading,
    error,
    updateCustomer,
  } = useCustomerDetail(customerId);

  const [editOpen, setEditOpen] = useState(false);

  // Pricing
  const {
    prices: customerPrices,
    previewActivation, createPrice, updatePrice, deletePrice,
    mixes: pricingMixes, additives: pricingAdditives, extras: pricingExtras,
  } = usePricingByCustomer(customerId);
  const [addPriceOpen, setAddPriceOpen] = useState(false);
  const [editingPrice, setEditingPrice] = useState<PriceConfigViewModel | null>(null);
  const [deletingPrice, setDeletingPrice] = useState<PriceConfigViewModel | null>(null);
  const [isPriceSaving, setIsPriceSaving] = useState(false);
  const [isPriceDeleting, setIsPriceDeleting] = useState(false);
  const [priceSubmitError, setPriceSubmitError] = useState<PricingSubmitError | null>(null);
  const [activationPreview, setActivationPreview] = useState<PriceActivationPreview | null>(null);
  const [pendingValues, setPendingValues] = useState<PriceCreateInput | null>(null);
  const [pendingMode, setPendingMode] = useState<"add" | "edit" | null>(null);

  function clearActivationFlow() {
    setActivationPreview(null);
    setPendingValues(null);
    setPendingMode(null);
  }

  async function saveAddPrice(values: PriceCreateInput) {
    setIsPriceSaving(true);
    setPriceSubmitError(null);
    try {
      await createPrice(values);
      clearActivationFlow();
      setAddPriceOpen(false);
      toast.success("Price override added.");
    } catch (err) {
      const submitError = getPricingSubmitError(err);
      if (submitError) {
        setPriceSubmitError(submitError);
      } else {
        toast.error(err instanceof Error ? err.message : "Failed to add price.");
      }
    } finally {
      setIsPriceSaving(false);
    }
  }

  async function saveUpdatePrice(values: PriceCreateInput) {
    if (!editingPrice) return;
    setIsPriceSaving(true);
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
      setIsPriceSaving(false);
    }
  }

  async function preparePriceSubmit(values: PriceCreateInput, mode: "add" | "edit") {
    setPriceSubmitError(null);
    clearActivationFlow();

    if (values.status !== "active") {
      if (mode === "add") {
        await saveAddPrice(values);
      } else {
        await saveUpdatePrice(values);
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
          await saveAddPrice(values);
        } else {
          await saveUpdatePrice(values);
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

  async function handleAddPrice(values: PriceCreateInput) {
    await preparePriceSubmit(values, "add");
  }

  async function handleUpdatePrice(values: PriceCreateInput) {
    await preparePriceSubmit(values, "edit");
  }

  async function handleConfirmReplacement() {
    if (!pendingValues || !pendingMode) return;
    const replacementValues: PriceCreateInput = {
      ...pendingValues,
      replaceExistingActive: true,
    };

    if (pendingMode === "add") {
      await saveAddPrice(replacementValues);
      return;
    }

    await saveUpdatePrice(replacementValues);
  }

  async function handleDeletePrice() {
    if (!deletingPrice) return;
    setIsPriceDeleting(true);
    try {
      await deletePrice(deletingPrice.id);
      setDeletingPrice(null);
      toast.success("Price deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete price.");
    } finally {
      setIsPriceDeleting(false);
    }
  }

  async function handleUpdate(values: CustomerCreateInput) {
    try {
      await updateCustomer(values);
      setEditOpen(false);
      toast.success("Customer updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update customer.");
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading customer...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load customer: {error.message}
        </p>
      </AppShell>
    );
  }

  if (!customer) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-lg font-medium">Customer not found</p>
          <Link to="/customers" className="text-sm underline">Back to Customers</Link>
        </div>
      </AppShell>
    );
  }

  const activeProjects = projects.filter((p) => p.status === "active").length;
  const creditUsedPct = customer.creditLimit > 0
    ? `${Math.round((customer.creditUsed / customer.creditLimit) * 100)}%`
    : "\u2014";

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back link + header */}
        <div>
          <Link to="/customers" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Back to Customers
          </Link>

          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                {customer.name} <span className="text-muted-foreground">({customer.code})</span>
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant={statusBadgeVariant[customer.status]}>{capitalize(customer.status)}</Badge>
                <Badge variant={creditBadgeVariant[customer.creditStatus]}>
                  {customer.creditStatus === "cod_only" ? "COD" : capitalize(customer.creditStatus)}
                </Badge>
                <Badge variant="secondary">{customer.priorityTierLabel}</Badge>
                <span>{customer.customerTypeLabel}</span>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </div>
        </div>

        {/* Metrics */}
        <MetricCardGrid
          items={[
            { label: "YTD Volume", value: `${customer.ytdVolumeYd.toLocaleString()} yd\u00B3` },
            { label: "Lifetime Volume", value: `${customer.lifetimeVolumeYd.toLocaleString()} yd\u00B3` },
            { label: "Avg Margin", value: customer.avgMarginPct != null ? `${customer.avgMarginPct.toFixed(1)}%` : "\u2014" },
            { label: "Avg Site Wait", value: customer.avgSiteWaitMin != null ? `${customer.avgSiteWaitMin.toFixed(0)} min` : "\u2014" },
            { label: "Active Projects", value: activeProjects },
            { label: "Credit Used", value: creditUsedPct, detail: customer.creditLimit > 0 ? `${formatCurrency(customer.creditUsed)} / ${formatCurrency(customer.creditLimit)}` : undefined },
          ]}
        />

        {/* Tabs */}
        <Tabs defaultValue="details">
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="projects">Projects ({projects.length})</TabsTrigger>
            <TabsTrigger value="pricing">Pricing ({customerPrices.length})</TabsTrigger>
          </TabsList>

          {/* Details tab */}
          <TabsContent value="details">
            <div className="space-y-4">
              {/* Identity */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identity</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Code" value={customer.code} />
                  <DetailField label="Name" value={customer.name} />
                  <DetailField label="External ID" value={customer.externalId ?? ""} />
                  <DetailField label="Type" value={customer.customerTypeLabel} />
                  <DetailField label="Status" value={capitalize(customer.status)} />
                  <DetailField label="DBA" value={customer.dba ?? "\u2014"} />
                </div>
              </Card>

              {/* Credit & Billing */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Credit & Billing</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Credit Status" value={customer.creditStatus === "cod_only" ? "COD Only" : capitalize(customer.creditStatus)} />
                  <DetailField label="Credit Limit" value={formatCurrency(customer.creditLimit)} />
                  <DetailField label="Credit Used" value={formatCurrency(customer.creditUsed)} />
                  <DetailField label="Overdue" value={formatCurrency(customer.overdueAmount)} />
                  <DetailField label="Payment Terms" value={customer.paymentTermsLabel} />
                  <DetailField label="Priority" value={customer.priorityTierLabel} />
                  <DetailField label="Tax Exempt" value={customer.taxExempt ? "Yes" : "No"} />
                  <DetailField label="PO Required" value={customer.poRequired ? "Yes" : "No"} />
                  {customer.taxExemptCertNo && (
                    <DetailField label="Tax Exempt Cert #" value={customer.taxExemptCertNo} />
                  )}
                </div>
              </Card>

              {/* Contact & Address */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contact & Address</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Phone" value={customer.phone ?? "\u2014"} />
                  <DetailField label="Email" value={customer.email ?? "\u2014"} />
                  <DetailField label="Website" value={customer.website ?? "\u2014"} />
                  <DetailField label="Billing Address" value={customer.billingAddressLabel ?? "\u2014"} />
                </div>
              </Card>

              {/* Operations */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Operations</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Default Plant" value={customer.defaultPlantName ?? "\u2014"} />
                </div>
                {customer.notes && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Notes</p>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{customer.notes}</p>
                  </div>
                )}
              </Card>
            </div>
          </TabsContent>

          {/* Projects tab */}
          <TabsContent value="projects">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {projects.length === 0
                    ? "No projects for this customer yet."
                    : `${projects.length} project${projects.length !== 1 ? "s" : ""} for this customer.`}
                </p>
                <Button size="sm" asChild>
                  <Link to="/projects">
                    View All Projects
                  </Link>
                </Button>
              </div>

              {projects.length > 0 && (
                <Card>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden sm:table-cell">Segment</TableHead>
                        <TableHead className="hidden md:table-cell">Volume</TableHead>
                        <TableHead className="hidden md:table-cell">DOT</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {projects.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>
                            <Link to={`/projects/${p.id}`} className="font-medium hover:underline">{p.code}</Link>
                          </TableCell>
                          <TableCell>
                            <Link to={`/projects/${p.id}`} className="hover:underline">{p.name}</Link>
                          </TableCell>
                          <TableCell>
                            <Badge variant={projectStatusBadgeVariant[p.status]}>{capitalize(p.status)}</Badge>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell text-muted-foreground">
                            {p.segmentLabel ?? "\u2014"}
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-muted-foreground">
                            {p.volumeProgressLabel}
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {p.isDotJob ? <Badge variant="warning">DOT</Badge> : <span className="text-muted-foreground">—</span>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </div>
          </TabsContent>

          {/* Pricing tab */}
          <TabsContent value="pricing">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {customerPrices.length === 0
                    ? "No price overrides for this customer."
                    : `${customerPrices.length} price override${customerPrices.length !== 1 ? "s" : ""} for this customer.`}
                </p>
                <Button
                  size="sm"
                  onClick={() => {
                    clearActivationFlow();
                    setPriceSubmitError(null);
                    setAddPriceOpen(true);
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Price Override
                </Button>
              </div>

              {customerPrices.length > 0 && (
                <Card>
                  <PricingTable
                    prices={customerPrices}
                    showScope={false}
                    onEdit={(price) => {
                      clearActivationFlow();
                      setPriceSubmitError(null);
                      setEditingPrice(price);
                    }}
                    onDelete={setDeletingPrice}
                  />
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Price Override sheet */}
      <Sheet
        open={addPriceOpen}
        onOpenChange={(open) => {
          setAddPriceOpen(open);
          if (!open) {
            clearActivationFlow();
            setPriceSubmitError(null);
          }
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Add Price Override</SheetTitle>
            <SheetDescription>Set a customer-specific price for a product.</SheetDescription>
          </SheetHeader>
          <PricingForm
            fixedScope={{ scope: "customer", scopeId: customerId, label: customer.name }}
            mixes={pricingMixes}
            additives={pricingAdditives}
            extras={pricingExtras}
            onSubmit={handleAddPrice}
            onCancel={() => {
              clearActivationFlow();
              setPriceSubmitError(null);
              setAddPriceOpen(false);
            }}
            isSubmitting={isPriceSaving}
            submitError={addPriceOpen ? priceSubmitError : null}
            onClearSubmitError={() => setPriceSubmitError(null)}
          />
        </SheetContent>
      </Sheet>

      {/* Edit Price sheet */}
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
            <SheetDescription>Update pricing details.</SheetDescription>
          </SheetHeader>
          {editingPrice && (
            <PricingForm
              key={editingPrice.id}
              price={editingPrice}
              fixedScope={{ scope: "customer", scopeId: customerId, label: customer.name }}
              mixes={pricingMixes}
              additives={pricingAdditives}
              extras={pricingExtras}
              onSubmit={handleUpdatePrice}
              onCancel={() => {
                clearActivationFlow();
                setEditingPrice(null);
                setPriceSubmitError(null);
              }}
              isSubmitting={isPriceSaving}
              submitError={editingPrice ? priceSubmitError : null}
              onClearSubmitError={() => setPriceSubmitError(null)}
            />
          )}
        </SheetContent>
      </Sheet>

      <PriceActivationDialog
        preview={activationPreview}
        pendingValues={pendingValues}
        isSubmitting={isPriceSaving}
        onConfirmReplace={handleConfirmReplacement}
        onClose={clearActivationFlow}
      />

      {/* Delete Price confirmation */}
      <Dialog open={!!deletingPrice} onOpenChange={(open) => { if (!open) setDeletingPrice(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Price</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the price for <strong>{deletingPrice?.productName}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingPrice(null)} disabled={isPriceDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeletePrice} disabled={isPriceDeleting}>
              {isPriceDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Customer sheet */}
      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Edit Customer</SheetTitle>
            <SheetDescription>Update customer details.</SheetDescription>
          </SheetHeader>
          <CustomerForm
            key={customer.id}
            customer={customer}
            plants={plants}
            onSubmit={handleUpdate}
            onCancel={() => setEditOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}
