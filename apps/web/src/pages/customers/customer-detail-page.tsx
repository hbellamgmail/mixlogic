import type { CustomerCreateInput, JobConfigViewModel } from "@dcop/types";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Pencil } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCustomerDetail } from "@/hooks/use-customer-detail";
import { CustomerForm } from "./components/customer-form";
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

const jobStatusBadgeVariant = {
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
    jobs,
    plants,
    isLoading,
    error,
    updateCustomer,
  } = useCustomerDetail(customerId);

  const [editOpen, setEditOpen] = useState(false);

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

  const activeJobs = jobs.filter((j) => j.status === "active").length;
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
            { label: "Active Jobs", value: activeJobs },
            { label: "Credit Used", value: creditUsedPct, detail: customer.creditLimit > 0 ? `${formatCurrency(customer.creditUsed)} / ${formatCurrency(customer.creditLimit)}` : undefined },
          ]}
        />

        {/* Tabs */}
        <Tabs defaultValue="details">
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="jobs">Jobs ({jobs.length})</TabsTrigger>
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

          {/* Jobs tab */}
          <TabsContent value="jobs">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {jobs.length === 0
                    ? "No jobs for this customer yet."
                    : `${jobs.length} job${jobs.length !== 1 ? "s" : ""} for this customer.`}
                </p>
                <Button size="sm" asChild>
                  <Link to="/jobs">
                    View All Jobs
                  </Link>
                </Button>
              </div>

              {jobs.length > 0 && (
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
                      {jobs.map((j) => (
                        <TableRow key={j.id}>
                          <TableCell>
                            <Link to={`/jobs/${j.id}`} className="font-medium hover:underline">{j.code}</Link>
                          </TableCell>
                          <TableCell>
                            <Link to={`/jobs/${j.id}`} className="hover:underline">{j.name}</Link>
                          </TableCell>
                          <TableCell>
                            <Badge variant={jobStatusBadgeVariant[j.status]}>{capitalize(j.status)}</Badge>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell text-muted-foreground">
                            {j.segmentLabel ?? "\u2014"}
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-muted-foreground">
                            {j.volumeProgressLabel}
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {j.isDotJob ? <Badge variant="warning">DOT</Badge> : <span className="text-muted-foreground">—</span>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Customer dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Customer</DialogTitle>
            <DialogDescription>Update customer details.</DialogDescription>
          </DialogHeader>
          <CustomerForm
            key={customer.id}
            customer={customer}
            plants={plants}
            onSubmit={handleUpdate}
            onCancel={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
