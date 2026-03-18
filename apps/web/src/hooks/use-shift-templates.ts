import type { ShiftTemplateCreateInput, ShiftTemplateUpdateInput } from "@dcop/types";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export function useShiftTemplates() {
  const utils = trpc.useUtils();

  const listQuery = trpc.schedule.listTemplates.useQuery();

  const createMut = trpc.schedule.createTemplate.useMutation({
    onSuccess: () => { utils.schedule.listTemplates.invalidate(); toast.success("Template created."); },
    onError: (err) => toast.error(err.message ?? "Failed to create template."),
  });

  const updateMut = trpc.schedule.updateTemplate.useMutation({
    onSuccess: () => { utils.schedule.listTemplates.invalidate(); toast.success("Template updated."); },
    onError: (err) => toast.error(err.message ?? "Failed to update template."),
  });

  const deleteMut = trpc.schedule.deleteTemplate.useMutation({
    onSuccess: () => { utils.schedule.listTemplates.invalidate(); toast.success("Template deleted."); },
    onError: (err) => toast.error(err.message ?? "Failed to delete template."),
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
