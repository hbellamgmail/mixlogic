import { useState } from "react";
import type { DemandTemplate, ShiftTemplate } from "@dcop/types";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useShiftTemplates } from "@/hooks/use-shift-templates";
import { useDemandTemplates } from "@/hooks/use-demand-templates";

import { DemandTemplateDialog } from "./demand-template-dialog";
import { ShiftTemplateDialog } from "./shift-template-dialog";

interface ShiftTemplatesTabProps {
  plants: { id: string; name: string }[];
}

export function ShiftTemplatesTab({ plants }: ShiftTemplatesTabProps) {
  const { templates, isLoading, createTemplate, updateTemplate, deleteTemplate, isCreating, isUpdating, isDeleting } = useShiftTemplates();
  const {
    templates: demandTemplates,
    isLoading: isDemandLoading,
    createTemplate: createDemandTemplate,
    updateTemplate: updateDemandTemplate,
    deleteTemplate: deleteDemandTemplate,
    isCreating: isCreatingDemand,
    isUpdating: isUpdatingDemand,
    isDeleting: isDeletingDemand,
  } = useDemandTemplates();
  const [editTemplate, setEditTemplate] = useState<ShiftTemplate | null>(null);
  const [editDemandTemplate, setEditDemandTemplate] = useState<DemandTemplate | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDemandOpen, setCreateDemandOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ShiftTemplate | null>(null);
  const [deleteDemandTarget, setDeleteDemandTarget] = useState<DemandTemplate | null>(null);

  if (isLoading || isDemandLoading) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Loading templates...</p>;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-medium text-foreground">Demand Templates</h2>
            <p className="text-xs text-muted-foreground">Reusable plant staffing targets for weekly planning.</p>
          </div>
          <Button size="sm" onClick={() => setCreateDemandOpen(true)}>Add Demand Template</Button>
        </div>

        {demandTemplates.length === 0 ? (
          <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">No demand templates yet.</p>
        ) : (
          <div className="rounded-lg border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                  <th className="px-4 py-2">Name</th>
                  <th className="px-4 py-2">Worker Type</th>
                  <th className="px-4 py-2">Effective Start</th>
                  <th className="px-4 py-2">Effective End</th>
                  <th className="px-4 py-2">Active</th>
                  <th className="px-4 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {demandTemplates.map((template) => (
                  <tr key={template.id}>
                    <td className="px-4 py-2 font-medium">{template.name}</td>
                    <td className="px-4 py-2 capitalize">{template.workerType.replace("_", " ")}</td>
                    <td className="px-4 py-2">{template.effectiveStart}</td>
                    <td className="px-4 py-2">{template.effectiveEnd ?? "—"}</td>
                    <td className="px-4 py-2">{template.isActive ? "Yes" : "No"}</td>
                    <td className="px-4 py-2 text-right">
                      <button className="mr-2 text-xs text-info hover:underline" onClick={() => setEditDemandTemplate(template)}>Edit</button>
                      <button className="text-xs text-danger hover:underline" onClick={() => setDeleteDemandTarget(template)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-medium text-foreground">Roster Templates</h2>
            <p className="text-xs text-muted-foreground">Recurring driver rosters that populate the weekly schedule.</p>
          </div>
          <Button size="sm" onClick={() => setCreateOpen(true)}>Add Roster Template</Button>
        </div>

        {templates.length === 0 ? (
          <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">No roster templates yet.</p>
        ) : (
          <div className="rounded-lg border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                  <th className="px-4 py-2">Name</th>
                  <th className="px-4 py-2">Workers</th>
                  <th className="px-4 py-2">Plant</th>
                  <th className="px-4 py-2">Effective Start</th>
                  <th className="px-4 py-2">Effective End</th>
                  <th className="px-4 py-2">Active</th>
                  <th className="px-4 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {templates.map((t) => {
                  const plantName = t.plantId ? plants.find((p) => p.id === t.plantId)?.name ?? "—" : "All";
                  return (
                    <tr key={t.id}>
                      <td className="px-4 py-2 font-medium">{t.name}</td>
                      <td className="px-4 py-2">{t.workerIds.length}</td>
                      <td className="px-4 py-2">{plantName}</td>
                      <td className="px-4 py-2">{t.effectiveStart}</td>
                      <td className="px-4 py-2">{t.effectiveEnd ?? "—"}</td>
                      <td className="px-4 py-2">{t.isActive ? "Yes" : "No"}</td>
                      <td className="px-4 py-2 text-right">
                        <button
                          className="mr-2 text-xs text-info hover:underline"
                          onClick={() => setEditTemplate(t)}
                        >
                          Edit
                        </button>
                        <button
                          className="text-xs text-danger hover:underline"
                          onClick={() => setDeleteTarget(t)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create dialog */}
      <ShiftTemplateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        plants={plants}
        onSubmit={async (data) => {
          await createTemplate(data);
          setCreateOpen(false);
        }}
        isPending={isCreating}
      />

      <DemandTemplateDialog
        open={createDemandOpen}
        onOpenChange={setCreateDemandOpen}
        plants={plants}
        onSubmit={async (data) => {
          await createDemandTemplate(data);
          setCreateDemandOpen(false);
        }}
        isPending={isCreatingDemand}
      />

      {/* Edit dialog */}
      {editTemplate && (
        <ShiftTemplateDialog
          open={!!editTemplate}
          onOpenChange={(open) => { if (!open) setEditTemplate(null); }}
          plants={plants}
          templateId={editTemplate.id}
          onSubmit={async (data) => {
            await updateTemplate(editTemplate.id, data);
            setEditTemplate(null);
          }}
          isPending={isUpdating}
        />
      )}

      {editDemandTemplate && (
        <DemandTemplateDialog
          open={!!editDemandTemplate}
          onOpenChange={(open) => { if (!open) setEditDemandTemplate(null); }}
          plants={plants}
          templateId={editDemandTemplate.id}
          onSubmit={async (data) => {
            await updateDemandTemplate(editDemandTemplate.id, data);
            setEditDemandTemplate(null);
          }}
          isPending={isUpdatingDemand}
        />
      )}

      {/* Delete confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Roster Template</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleteTarget?.name}&rdquo;? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={isDeleting}
              onClick={async () => {
                if (deleteTarget) {
                  await deleteTemplate(deleteTarget.id);
                  setDeleteTarget(null);
                }
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteDemandTarget} onOpenChange={(open) => { if (!open) setDeleteDemandTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Demand Template</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleteDemandTarget?.name}&rdquo;? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDemandTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={isDeletingDemand}
              onClick={async () => {
                if (deleteDemandTarget) {
                  await deleteDemandTemplate(deleteDemandTarget.id);
                  setDeleteDemandTarget(null);
                }
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
