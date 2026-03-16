import type { JobConfigViewModel, JobCreateInput } from "@dcop/types";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Briefcase, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { useJobs } from "@/hooks/use-jobs";
import { JobForm } from "./components/job-form";

type StatusFilter = "all" | "active" | "completed" | "on_hold" | "cancelled";

const statusBadgeVariant = {
  active: "success",
  completed: "secondary",
  on_hold: "warning",
  cancelled: "danger",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

export function JobsPage() {
  const { jobs, customers, plants, mixes, isLoading, error, addJob, updateJob, deleteJob } = useJobs();

  const [addOpen, setAddOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobConfigViewModel | null>(null);
  const [deletingJob, setDeletingJob] = useState<JobConfigViewModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = useMemo(() => {
    let result = statusFilter === "all" ? jobs : jobs.filter((j) => j.status === statusFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (j) =>
          j.name.toLowerCase().includes(q) ||
          j.code.toLowerCase().includes(q) ||
          j.customerName.toLowerCase().includes(q) ||
          (j.poNumber && j.poNumber.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [jobs, statusFilter, searchQuery]);

  const totalJobs = jobs.length;
  const activeJobs = jobs.filter((j) => j.status === "active").length;
  const dotJobs = jobs.filter((j) => j.isDotJob).length;
  const onHoldJobs = jobs.filter((j) => j.status === "on_hold").length;

  async function handleAdd(values: JobCreateInput) {
    try {
      await addJob(values);
      setAddOpen(false);
      toast.success("Job added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add job.");
    }
  }

  async function handleUpdate(values: JobCreateInput) {
    if (!editingJob) return;
    try {
      await updateJob(editingJob.id, values);
      setEditingJob(null);
      toast.success("Job updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update job.");
    }
  }

  async function handleConfirmDelete() {
    if (!deletingJob) return;
    setIsDeleting(true);
    try {
      await deleteJob(deletingJob.id);
      setDeletingJob(null);
      toast.success("Job deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete job.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading jobs...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load jobs: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Jobs</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage construction projects and job sites.
            </p>
          </div>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Job
          </Button>
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total", value: totalJobs },
            { label: "Active", value: activeJobs },
            { label: "DOT Jobs", value: dotJobs },
            { label: "On Hold", value: onHoldJobs },
          ]}
        />

        {/* Search + Status filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(["all", "active", "completed", "on_hold", "cancelled"] as const).map((s) => (
              <Button
                key={s}
                variant={statusFilter === s ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter(s)}
              >
                {s === "all" ? "All" : capitalize(s)}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search jobs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Empty state */}
        {filtered.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Briefcase className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">
              {jobs.length === 0 ? "No jobs yet" : "No matching jobs"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {jobs.length === 0
                ? "Add your first job to start managing projects."
                : "Try a different filter or search term."}
            </p>
          </Card>
        )}

        {/* Table */}
        {filtered.length > 0 && (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">Segment</TableHead>
                  <TableHead className="hidden md:table-cell">Pour Type</TableHead>
                  <TableHead className="hidden lg:table-cell">Volume</TableHead>
                  <TableHead className="hidden lg:table-cell">DOT</TableHead>
                  <TableHead className="hidden xl:table-cell">Plant</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((j) => (
                  <TableRow key={j.id}>
                    <TableCell>
                      <Link to={`/jobs/${j.id}`} className="font-medium hover:underline">
                        {j.code}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link to={`/jobs/${j.id}`} className="hover:underline">
                        {j.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link to={`/customers/${j.customerId}`} className="text-muted-foreground hover:underline">
                        {j.customerName}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant[j.status]}>{capitalize(j.status)}</Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {j.segmentLabel ?? "\u2014"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {j.pourTypeLabel ?? "\u2014"}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-muted-foreground">
                      {j.volumeProgressLabel}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {j.isDotJob ? <Badge variant="warning">DOT</Badge> : <span className="text-muted-foreground">\u2014</span>}
                    </TableCell>
                    <TableCell className="hidden xl:table-cell text-muted-foreground">
                      {j.defaultPlantName ?? "\u2014"}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditingJob(j)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingJob(j)}>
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

      {/* Add Job dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Job</DialogTitle>
            <DialogDescription>Create a new construction project or job site.</DialogDescription>
          </DialogHeader>
          <JobForm
            customers={customers}
            plants={plants}
            mixes={mixes}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Job dialog */}
      <Dialog open={!!editingJob} onOpenChange={(open) => { if (!open) setEditingJob(null); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Job</DialogTitle>
            <DialogDescription>Update job details.</DialogDescription>
          </DialogHeader>
          {editingJob && (
            <JobForm
              key={editingJob.id}
              job={editingJob}
              customers={customers}
              plants={plants}
              mixes={mixes}
              onSubmit={handleUpdate}
              onCancel={() => setEditingJob(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deletingJob} onOpenChange={(open) => { if (!open) setDeletingJob(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Job</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingJob?.name}</strong> ({deletingJob?.code})? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingJob(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
