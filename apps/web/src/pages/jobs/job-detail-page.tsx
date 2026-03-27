import type {
  JobCreateInput,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useJobDetail } from "@/hooks/use-job-detail";
import { usePricingByJob } from "@/hooks/use-pricing";
import { JobForm } from "./components/job-form";
import { PriceActivationDialog } from "@/pages/pricing/components/price-activation-dialog";
import { PricingForm } from "@/pages/pricing/components/pricing-form";
import { getPricingSubmitError, type PricingSubmitError } from "@/pages/pricing/components/pricing-submit-error";
import { PricingTable } from "@/pages/pricing/components/pricing-table";

const statusBadgeVariant = {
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

export function JobDetailPage() {
  const { id } = useParams();
  const jobId = id ?? "";

  const {
    job,
    customer,
    plants,
    mixes,
    isLoading,
    error,
    updateJob,
  } = useJobDetail(jobId);

  const [editOpen, setEditOpen] = useState(false);

  // Pricing
  const {
    prices: jobPrices,
    previewActivation, createPrice, updatePrice, deletePrice,
    mixes: pricingMixes, additives: pricingAdditives, extras: pricingExtras,
  } = usePricingByJob(jobId);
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

  async function handleUpdate(values: JobCreateInput) {
    try {
      await updateJob(values);
      setEditOpen(false);
      toast.success("Job updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update job.");
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading job...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load job: {error.message}
        </p>
      </AppShell>
    );
  }

  if (!job) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-lg font-medium">Job not found</p>
          <Link to="/jobs" className="text-sm underline">Back to Jobs</Link>
        </div>
      </AppShell>
    );
  }

  const completionPct = job.estimatedVolumeYd && job.estimatedVolumeYd > 0
    ? `${Math.round((job.deliveredVolumeYd / job.estimatedVolumeYd) * 100)}%`
    : "\u2014";

  // Build customers array for form (just the current customer if available)
  const customersForForm = customer ? [{ id: customer.id, name: customer.name }] : [];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back link + header */}
        <div>
          <Link to="/jobs" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Back to Jobs
          </Link>

          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                {job.name} <span className="text-muted-foreground">({job.code})</span>
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant={statusBadgeVariant[job.status]}>{capitalize(job.status)}</Badge>
                {job.segmentLabel && <Badge variant="secondary">{job.segmentLabel}</Badge>}
                {job.isDotJob && <Badge variant="warning">DOT</Badge>}
                {job.isPrevailingWage && <Badge variant="info">Prevailing Wage</Badge>}
                <span>·</span>
                <Link to={`/customers/${job.customerId}`} className="hover:underline">
                  {job.customerName}
                </Link>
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
            { label: "Est. Volume", value: job.estimatedVolumeYd != null ? `${job.estimatedVolumeYd.toLocaleString()} yd\u00B3` : "\u2014" },
            { label: "Delivered", value: `${job.deliveredVolumeYd.toLocaleString()} yd\u00B3` },
            { label: "Completion", value: completionPct },
            { label: "Travel Time", value: job.travelTimeMin != null ? `${job.travelTimeMin} min` : "\u2014" },
          ]}
        />

        {/* Tabs */}
        <Tabs defaultValue="details">
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="pricing">Pricing ({jobPrices.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="details">
            <div className="space-y-4">
              {/* Identity */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identity</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Code" value={job.code} />
                  <DetailField label="Name" value={job.name} />
                  <DetailField label="External ID" value={job.externalId ?? ""} />
                  <DetailField label="Status" value={capitalize(job.status)} />
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Customer</p>
                    <Link to={`/customers/${job.customerId}`} className="mt-1 block text-sm hover:underline">
                      {job.customerName}
                    </Link>
                  </div>
                </div>
              </Card>

              {/* Site & Location */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Site & Location</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Address" value={job.siteAddressLabel || "\u2014"} />
                  <DetailField label="County" value={job.county ?? "\u2014"} />
                  <DetailField label="Max Truck Size" value={job.maxTruckSize ? capitalize(job.maxTruckSize) : "Standard"} />
                </div>
                {job.accessNotes && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Access Notes</p>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{job.accessNotes}</p>
                  </div>
                )}
              </Card>

              {/* Pour Info */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pour Info</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Pour Type" value={job.pourTypeLabel ?? "\u2014"} />
                  <DetailField label="Placement Method" value={job.placementMethodLabel ?? "\u2014"} />
                  <DetailField label="Segment" value={job.segmentLabel ?? "\u2014"} />
                  <DetailField label="Default Mix" value={job.defaultMixName ?? "\u2014"} />
                  <DetailField label="Est. Volume" value={job.estimatedVolumeYd != null ? `${job.estimatedVolumeYd.toLocaleString()} yd\u00B3` : "\u2014"} />
                  <DetailField label="Delivered" value={`${job.deliveredVolumeYd.toLocaleString()} yd\u00B3`} />
                </div>
              </Card>

              {/* Scheduling */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Scheduling</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Start Date" value={job.startDate ?? "\u2014"} />
                  <DetailField label="Est. End Date" value={job.estimatedEndDate ?? "\u2014"} />
                  <DetailField label="Delivery Window" value={job.preferredDeliveryWindow ?? "\u2014"} />
                  <DetailField label="Load Spacing" value={job.loadSpacingMin != null ? `${job.loadSpacingMin} min` : "\u2014"} />
                </div>
              </Card>

              {/* Commercial & Compliance */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Commercial & Compliance</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="PO Number" value={job.poNumber ?? "\u2014"} />
                  <DetailField label="DOT Job" value={job.isDotJob ? "Yes" : "No"} />
                  <DetailField label="Prevailing Wage" value={job.isPrevailingWage ? "Yes" : "No"} />
                </div>
              </Card>

              {/* Operations */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Operations</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Default Plant" value={job.defaultPlantName ?? "\u2014"} />
                  <DetailField label="Travel Time" value={job.travelTimeMin != null ? `${job.travelTimeMin} min` : "\u2014"} />
                  <DetailField label="Site Contact" value={job.siteContactName ?? "\u2014"} />
                  <DetailField label="Contact Phone" value={job.siteContactPhone ?? "\u2014"} />
                </div>
                {job.notes && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Notes</p>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{job.notes}</p>
                  </div>
                )}
              </Card>
            </div>
          </TabsContent>

          {/* Pricing tab */}
          <TabsContent value="pricing">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {jobPrices.length === 0
                    ? "No price overrides for this job."
                    : `${jobPrices.length} price override${jobPrices.length !== 1 ? "s" : ""} for this job.`}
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

              {jobPrices.length > 0 && (
                <Card>
                  <PricingTable
                    prices={jobPrices}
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
            <SheetDescription>Set a job-specific price for a product.</SheetDescription>
          </SheetHeader>
          <PricingForm
            fixedScope={{ scope: "job", scopeId: jobId, label: `${job.code} — ${job.name}` }}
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
              fixedScope={{ scope: "job", scopeId: jobId, label: `${job.code} — ${job.name}` }}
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

      {/* Edit Job sheet */}
      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Edit Job</SheetTitle>
            <SheetDescription>Update job details.</SheetDescription>
          </SheetHeader>
          <JobForm
            key={job.id}
            job={job}
            customers={customersForForm}
            plants={plants}
            mixes={mixes}
            onSubmit={handleUpdate}
            onCancel={() => setEditOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}
