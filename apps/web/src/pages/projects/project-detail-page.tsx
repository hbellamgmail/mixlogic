import type { ProjectCreateInput } from "@dcop/types";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { useProjectDetail } from "@/hooks/use-project-detail";
import { formatCurrency } from "@/lib/format";
import { SoldProductsTab } from "./components/sold-products-tab";
import { ProjectForm } from "./components/project-form";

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

export function ProjectDetailPage() {
  const { id } = useParams();
  const projectId = id ?? "";

  const {
    project,
    customer,
    plants,
    mixes,
    extras: detailExtras,
    additives: detailAdditives,
    lines,
    isLoading,
    error,
    updateProject,
    addLine: addProjectLine,
    updateLine: updateProjectLine,
    cancelLine: cancelProjectLine,
    lineHistory,
  } = useProjectDetail(projectId);

  const [editOpen, setEditOpen] = useState(false);
  const { can } = useAuth();
  const canWrite = can("customers", "write");

  async function handleUpdate(values: ProjectCreateInput) {
    try {
      await updateProject(values);
      setEditOpen(false);
      toast.success("Project updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update project.");
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading project...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load project: {error.message}
        </p>
      </AppShell>
    );
  }

  if (!project) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-lg font-medium">Project not found</p>
          <Link to="/projects" className="text-sm underline">Back to Projects</Link>
        </div>
      </AppShell>
    );
  }

  const completionPct = project.estimatedVolumeYd && project.estimatedVolumeYd > 0
    ? `${Math.round((project.deliveredVolumeYd / project.estimatedVolumeYd) * 100)}%`
    : "\u2014";
  const committedValue = lines.reduce((sum, line) => sum + (line.committedTotal ?? 0), 0);

  // Build customers array for form (just the current customer if available)
  const customersForForm = customer ? [{ id: customer.id, name: customer.name }] : [];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back link + header */}
        <div>
          <Link to="/projects" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Back to Projects
          </Link>

          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                {project.name} <span className="text-muted-foreground">({project.code})</span>
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant={statusBadgeVariant[project.status]}>{capitalize(project.status)}</Badge>
                {project.segmentLabel && <Badge variant="secondary">{project.segmentLabel}</Badge>}
                {project.isDotJob && <Badge variant="warning">DOT</Badge>}
                {project.isPrevailingWage && <Badge variant="info">Prevailing Wage</Badge>}
                <span>·</span>
                <Link to={`/customers/${project.customerId}`} className="hover:underline">
                  {project.customerName}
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
            { label: "Est. Volume", value: project.estimatedVolumeYd != null ? `${project.estimatedVolumeYd.toLocaleString()} yd\u00B3` : "\u2014" },
            { label: "Delivered", value: `${project.deliveredVolumeYd.toLocaleString()} yd\u00B3` },
            { label: "Completion", value: completionPct },
            { label: "Committed Value", value: formatCurrency(committedValue), detail: `${lines.length} product${lines.length !== 1 ? "s" : ""}` },
            { label: "Travel Time", value: project.travelTimeMin != null ? `${project.travelTimeMin} min` : "\u2014" },
          ]}
        />

        {/* Tabs */}
        <Tabs defaultValue="details">
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="sold-products">Committed Products ({lines.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="details">
            <div className="space-y-4">
              {/* Identity */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identity</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Code" value={project.code} />
                  <DetailField label="Name" value={project.name} />
                  <DetailField label="External ID" value={project.externalId ?? ""} />
                  <DetailField label="Status" value={capitalize(project.status)} />
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">Customer</p>
                    <Link to={`/customers/${project.customerId}`} className="mt-1 block text-sm hover:underline">
                      {project.customerName}
                    </Link>
                  </div>
                </div>
              </Card>

              {/* Site & Location */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Site & Location</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Address" value={project.siteAddressLabel || "\u2014"} />
                  <DetailField label="County" value={project.county ?? "\u2014"} />
                  <DetailField label="Max Truck Size" value={project.maxTruckSize ? capitalize(project.maxTruckSize) : "Standard"} />
                </div>
                {project.accessNotes && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Access Notes</p>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{project.accessNotes}</p>
                  </div>
                )}
              </Card>

              {/* Pour Info */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pour Info</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Pour Type" value={project.pourTypeLabel ?? "\u2014"} />
                  <DetailField label="Placement Method" value={project.placementMethodLabel ?? "\u2014"} />
                  <DetailField label="Segment" value={project.segmentLabel ?? "\u2014"} />
                  <DetailField label="Default Mix" value={project.defaultMixName ?? "\u2014"} />
                  <DetailField label="Est. Volume" value={project.estimatedVolumeYd != null ? `${project.estimatedVolumeYd.toLocaleString()} yd\u00B3` : "\u2014"} />
                  <DetailField label="Delivered" value={`${project.deliveredVolumeYd.toLocaleString()} yd\u00B3`} />
                </div>
              </Card>

              {/* Scheduling */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Scheduling</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Start Date" value={project.startDate ?? "\u2014"} />
                  <DetailField label="Est. End Date" value={project.estimatedEndDate ?? "\u2014"} />
                  <DetailField label="Delivery Window" value={project.preferredDeliveryWindow ?? "\u2014"} />
                  <DetailField label="Load Spacing" value={project.loadSpacingMin != null ? `${project.loadSpacingMin} min` : "\u2014"} />
                </div>
              </Card>

              {/* Commercial & Compliance */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Commercial & Compliance</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="PO Number" value={project.poNumber ?? "\u2014"} />
                  <DetailField label="DOT Job" value={project.isDotJob ? "Yes" : "No"} />
                  <DetailField label="Prevailing Wage" value={project.isPrevailingWage ? "Yes" : "No"} />
                </div>
              </Card>

              {/* Operations */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Operations</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Default Plant" value={project.defaultPlantName ?? "\u2014"} />
                  <DetailField label="Travel Time" value={project.travelTimeMin != null ? `${project.travelTimeMin} min` : "\u2014"} />
                  <DetailField label="Site Contact" value={project.siteContactName ?? "\u2014"} />
                  <DetailField label="Contact Phone" value={project.siteContactPhone ?? "\u2014"} />
                </div>
                {project.notes && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Notes</p>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{project.notes}</p>
                  </div>
                )}
              </Card>
            </div>
          </TabsContent>

          {/* Committed Products tab — committed bid lines */}
          <TabsContent value="sold-products">
            <SoldProductsTab
              lines={lines}
              lineHistory={lineHistory}
              mixes={mixes}
              extras={detailExtras}
              additives={detailAdditives}
              customerId={project.customerId}
              projectStartDate={project.startDate}
              onAdd={addProjectLine}
              onUpdate={updateProjectLine}
              onCancel={cancelProjectLine}
              canWrite={canWrite}
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Project sheet */}
      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Edit Project</SheetTitle>
            <SheetDescription>Update project details.</SheetDescription>
          </SheetHeader>
          <ProjectForm
            key={project.id}
            project={project}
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
