import type { PlantDashboardViewModel, PlantOpsCardViewModel } from "@dcop/types";

import { trpc } from "@/lib/trpc";

/** Real plants → PlantOpsCardViewModel[] for the /plant-ops listing page. */
export function usePlantOpsCards() {
  const { data, isLoading, error } = trpc.plant.listOpsCards.useQuery(
    undefined,
    { refetchInterval: 30_000 },
  );
  const cards: PlantOpsCardViewModel[] = data ?? [];
  return { cards, isLoading, error };
}

/** Real plant → PlantDashboardViewModel for the /plant-ops/:id dashboard page. */
export function usePlantDashboard(plantId: string | undefined) {
  const { data, isLoading, error } = trpc.plant.getDashboard.useQuery(
    { plantId: plantId ?? "" },
    {
      enabled: !!plantId,
      refetchInterval: 30_000,
    },
  );
  const dashboard: PlantDashboardViewModel | null = data ?? null;
  return { dashboard, isLoading, error };
}
