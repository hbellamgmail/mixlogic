import type { ProjectCatalogQueryInput, ProjectConfigViewModel, ProjectCreateInput } from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Briefcase, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import type { FilterDimension, FilterState } from "@/components/faceted-filter";
import { FilterBar } from "@/components/filter-bar";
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
import { useProjects } from "@/hooks/use-projects";
import { ProjectForm } from "./components/project-form";

const PAGE_SIZE = 50;

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "status",
    label: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "completed", label: "Completed" },
      { value: "on_hold", label: "On Hold" },
      { value: "cancelled", label: "Cancelled" },
    ],
  },
  {
    key: "segment",
    label: "Segment",
    options: [
      { value: "residential", label: "Residential" },
      { value: "commercial", label: "Commercial" },
      { value: "infrastructure", label: "Infrastructure" },
      { value: "industrial", label: "Industrial" },
      { value: "institutional", label: "Institutional" },
    ],
  },
];

const statusBadgeVariant = {
  active: "success",
  completed: "secondary",
  on_hold: "warning",
  cancelled: "danger",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

/* ---- Convert FilterState Sets → sorted arrays for API ---- */
function toFilterValues<T extends string>(values: Set<string> | undefined): T[] | undefined {
  if (!values || values.size === 0) return undefined;
  return Array.from(values).sort() as T[];
}

export function ProjectsPage() {
  const { can } = useAuth();
  const canWrite = can("customers", "write");
  const canDelete = can("customers", "delete");

  // Sheets / dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectConfigViewModel | null>(null);
  const [deletingProject, setDeletingProject] = useState<ProjectConfigViewModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filters
  const [filters, setFilters] = useState<FilterState>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");

  // Pagination
  const [page, setPage] = useState(1);

  // Debounce search (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset page on filter/search change
  useEffect(() => {
    setPage(1);
  }, [filters, debouncedSearchQuery]);

  /* ---- Build server catalog input ---- */
  const statuses = useMemo(() => toFilterValues<"active" | "completed" | "on_hold" | "cancelled">(filters.status), [filters.status]);
  const segments = useMemo(() => toFilterValues<"residential" | "commercial" | "infrastructure" | "industrial" | "institutional">(filters.segment), [filters.segment]);

  const catalogInput = useMemo<ProjectCatalogQueryInput>(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearchQuery || undefined,
      statuses,
      segments,
    }),
    [page, debouncedSearchQuery, statuses, segments],
  );

  const {
    projects,
    allProjects,
    totalItems,
    totalPages,
    hasPrevious,
    hasNext,
    isFetching,
    customers,
    plants,
    mixes,
    extras,
    additives,
    isLoading,
    error,
    addProject,
    updateProject,
    deleteProject,
  } = useProjects(catalogInput);

  // Clamp page when totalPages changes
  const currentPage = useMemo(() => Math.min(page, Math.max(totalPages, 1)), [page, totalPages]);
  useEffect(() => {
    if (page > Math.max(totalPages, 1)) {
      setPage(Math.max(totalPages, 1));
    }
  }, [page, totalPages]);

  const pageStart = totalItems === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = totalItems === 0 ? 0 : Math.min(currentPage * PAGE_SIZE, totalItems);

  /* ---- Summary metrics ---- */
  const totalProjects = allProjects.length;
  const activeProjects = allProjects.filter((p) => p.status === "active").length;
  const dotProjects = allProjects.filter((p) => p.isDotJob).length;
  const onHoldProjects = allProjects.filter((p) => p.status === "on_hold").length;

  /* ---- Handlers ---- */
  async function handleAdd(values: ProjectCreateInput) {
    try {
      await addProject(values);
      setAddOpen(false);
      toast.success("Project added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add project.");
    }
  }

  async function handleUpdate(values: ProjectCreateInput) {
    if (!editingProject) return;
    try {
      await updateProject(editingProject.id, values);
      setEditingProject(null);
      toast.success("Project updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update project.");
    }
  }

  async function handleConfirmDelete() {
    if (!deletingProject) return;
    setIsDeleting(true);
    try {
      await deleteProject(deletingProject.id);
      setDeletingProject(null);
      toast.success("Project deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete project.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading projects...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load projects: {error.message}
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
            <h1 className="text-xl font-semibold tracking-tight">Projects</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage construction projects and job sites.
            </p>
          </div>
          {canWrite && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Project
            </Button>
          )}
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total", value: totalProjects },
            { label: "Active", value: activeProjects },
            { label: "DOT Jobs", value: dotProjects },
            { label: "On Hold", value: onHoldProjects },
          ]}
        />

        {/* Filters */}
        <FilterBar
          dimensions={FILTER_DIMENSIONS}
          filters={filters}
          onFiltersChange={setFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search projects..."
        />

        {/* Empty state */}
        {totalProjects === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Briefcase className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No projects yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first project to start managing work.
            </p>
          </Card>
        )}

        {/* Table */}
        {projects.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-card">
            <div className="overflow-x-auto">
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
                  {projects.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Link to={`/projects/${p.id}`} className="font-medium hover:underline">
                          {p.code}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link to={`/projects/${p.id}`} className="hover:underline">
                          {p.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link to={`/customers/${p.customerId}`} className="text-muted-foreground hover:underline">
                          {p.customerName}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant[p.status]}>{capitalize(p.status)}</Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-muted-foreground">
                        {p.segmentLabel ?? "\u2014"}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-muted-foreground">
                        {p.pourTypeLabel ?? "\u2014"}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">
                        {p.volumeProgressLabel}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {p.isDotJob ? <Badge variant="warning">DOT</Badge> : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-muted-foreground">
                        {p.defaultPlantName ?? "\u2014"}
                      </TableCell>
                      {canWrite && (
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setEditingProject(p)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              {canDelete && <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingProject(p)}>
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Pagination footer */}
            <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-muted-foreground">
                Showing {pageStart}–{pageEnd} of {totalItems} projects
                {isFetching ? " · Updating..." : ""}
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
                    disabled={!hasPrevious || isFetching}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(currentPage + 1)}
                    disabled={!hasNext || isFetching}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filtered empty state */}
        {totalProjects > 0 && projects.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching projects</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or search query.
            </p>
          </Card>
        )}
      </div>

      {/* Add Project sheet */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Add Project</SheetTitle>
            <SheetDescription>Create a new construction project or job site.</SheetDescription>
          </SheetHeader>
          <ProjectForm
            customers={customers}
            plants={plants}
            mixes={mixes}
            extras={extras}
            additives={additives}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Edit Project sheet */}
      <Sheet open={!!editingProject} onOpenChange={(open) => { if (!open) setEditingProject(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Edit Project</SheetTitle>
            <SheetDescription>Update project details.</SheetDescription>
          </SheetHeader>
          {editingProject && (
            <ProjectForm
              key={editingProject.id}
              project={editingProject}
              customers={customers}
              plants={plants}
              mixes={mixes}
              extras={extras}
              additives={additives}
              onSubmit={handleUpdate}
              onCancel={() => setEditingProject(null)}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deletingProject} onOpenChange={(open) => { if (!open) setDeletingProject(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Project</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingProject?.name}</strong> ({deletingProject?.code})? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingProject(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
