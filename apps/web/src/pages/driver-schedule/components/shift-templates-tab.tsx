import { useState } from "react";
import type { ShiftTemplate } from "@dcop/types";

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

import { ShiftTemplateDialog } from "./shift-template-dialog";

interface ShiftTemplatesTabProps {
  plants: { id: string; name: string }[];
}

export function ShiftTemplatesTab({ plants }: ShiftTemplatesTabProps) {
  const { templates, isLoading, createTemplate, updateTemplate, deleteTemplate, isCreating, isUpdating, isDeleting } = useShiftTemplates();
  const [editTemplate, setEditTemplate] = useState<ShiftTemplate | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ShiftTemplate | null>(null);

  if (isLoading) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Loading templates...</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-foreground">Shift Templates</h2>
        <Button size="sm" onClick={() => setCreateOpen(true)}>Add Template</Button>
      </div>

      {templates.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No shift templates yet.</p>
      ) : (
        <div className="rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Worker Type</th>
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
                    <td className="px-4 py-2 capitalize">{t.workerType.replace("_", " ")}</td>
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

      {/* Delete confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Template</DialogTitle>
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
    </div>
  );
}
