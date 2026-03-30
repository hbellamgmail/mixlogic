import type { ShiftTemplateCreateInput, ShiftTemplateUpdateInput } from "@dcop/types";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export function useShiftTemplates() {
  const utils = trpc.useUtils();

  const listQuery = trpc.schedule.listTemplates.useQuery();

  const createMut = trpc.schedule.createTemplate.useMutation({
    onSuccess: () => { utils.schedule.listTemplates.invalidate(); toast.success("Roster template created."); },
    onError: (err) => toast.error(err.message ?? "Failed to create roster template."),
  });

  const updateMut = trpc.schedule.updateTemplate.useMutation({
    onSuccess: () => { utils.schedule.listTemplates.invalidate(); toast.success("Roster template updated."); },
    onError: (err) => toast.error(err.message ?? "Failed to update roster template."),
  });

  const deleteMut = trpc.schedule.deleteTemplate.useMutation({
    onSuccess: () => { utils.schedule.listTemplates.invalidate(); toast.success("Roster template deleted."); },
    onError: (err) => toast.error(err.message ?? "Failed to delete roster template."),
  });

  return {
    templates: listQuery.data ?? [],
    isLoading: listQuery.isLoading,
    error: listQuery.error,

    createTemplate: (data: ShiftTemplateCreateInput) => createMut.mutateAsync(data),
    updateTemplate: (templateId: string, data: ShiftTemplateUpdateInput) =>
      updateMut.mutateAsync({ templateId, ...data }),
    deleteTemplate: (templateId: string) => deleteMut.mutateAsync({ templateId }),

    isCreating: createMut.isPending,
    isUpdating: updateMut.isPending,
    isDeleting: deleteMut.isPending,
  };
}
