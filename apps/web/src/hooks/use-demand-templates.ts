import type { DemandTemplateCreateInput, DemandTemplateUpdateInput } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export function useDemandTemplates() {
  const utils = trpc.useUtils();

  const listQuery = trpc.schedule.listDemandTemplates.useQuery();

  const createMut = trpc.schedule.createDemandTemplate.useMutation({
    onSuccess: () => { utils.schedule.listDemandTemplates.invalidate(); toast.success("Demand template created."); },
    onError: (err) => toast.error(err.message ?? "Failed to create demand template."),
  });

  const updateMut = trpc.schedule.updateDemandTemplate.useMutation({
    onSuccess: () => { utils.schedule.listDemandTemplates.invalidate(); toast.success("Demand template updated."); },
    onError: (err) => toast.error(err.message ?? "Failed to update demand template."),
  });

  const deleteMut = trpc.schedule.deleteDemandTemplate.useMutation({
    onSuccess: () => { utils.schedule.listDemandTemplates.invalidate(); toast.success("Demand template deleted."); },
    onError: (err) => toast.error(err.message ?? "Failed to delete demand template."),
  });

  return {
    templates: listQuery.data ?? [],
    isLoading: listQuery.isLoading,
    error: listQuery.error,

    createTemplate: (data: DemandTemplateCreateInput) => createMut.mutateAsync(data),
    updateTemplate: (templateId: string, data: DemandTemplateUpdateInput) =>
      updateMut.mutateAsync({ templateId, ...data }),
    deleteTemplate: (templateId: string) => deleteMut.mutateAsync({ templateId }),

    isCreating: createMut.isPending,
    isUpdating: updateMut.isPending,
    isDeleting: deleteMut.isPending,
  };
}
