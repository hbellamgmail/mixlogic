import type { Customer, Mix, Plant, Project, ProjectCatalogQueryInput, ProjectConfigViewModel, ProjectCreateInput, ProjectUpdateInput } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate, formatAddress } from "@/lib/format";

const projectStatusToneMap: Record<string, "success" | "neutral" | "warning" | "danger"> = {
  active: "success",
  completed: "neutral",
  on_hold: "warning",
  cancelled: "danger",
};

const pourTypeLabels: Record<string, string> = {
  flatwork: "Flatwork",
  structural: "Structural",
  foundation: "Foundation",
  walls: "Walls",
  paving: "Paving",
  grout: "Grout",
  other: "Other",
};

const placementMethodLabels: Record<string, string> = {
  direct: "Direct",
  boom_pump: "Boom Pump",
  line_pump: "Line Pump",
  conveyor: "Conveyor",
  bucket: "Bucket",
  other: "Other",
};

const segmentLabels: Record<string, string> = {
  residential: "Residential",
  commercial: "Commercial",
  infrastructure: "Infrastructure",
  industrial: "Industrial",
  institutional: "Institutional",
};

function mapProjectToViewModel(
  project: Project,
  customerLookup: Map<string, Customer>,
  plantLookup: Map<string, Plant>,
  mixLookup: Map<string, Mix>,
): ProjectConfigViewModel {
  const customer = customerLookup.get(project.customerId);
  const defaultPlant = project.defaultPlantId ? plantLookup.get(project.defaultPlantId) : null;
  const defaultMix = project.defaultMixId ? mixLookup.get(project.defaultMixId) : null;
  const delivered = project.deliveredVolumeYd;
  const estimated = project.estimatedVolumeYd;
  const volumeProgressLabel = estimated
    ? `${delivered.toLocaleString()} / ${estimated.toLocaleString()} yd³`
    : `${delivered.toLocaleString()} yd³`;
  const dateRangeLabel =
    project.startDate && project.estimatedEndDate
      ? `${project.startDate} – ${project.estimatedEndDate}`
      : project.startDate ?? null;

  return {
    id: project.id,
    externalId: project.externalId,
    code: project.code,
    name: project.name,
    customerId: project.customerId,
    customerName: customer?.name ?? "Unknown",
    status: project.status,
    statusTone: projectStatusToneMap[project.status] ?? "neutral",
    siteAddress: project.siteAddress,
    siteAddressLabel: formatAddress(project.siteAddress) ?? "",
    county: project.county,
    lat: project.lat,
    lng: project.lng,
    accessNotes: project.accessNotes,
    maxTruckSize: project.maxTruckSize,
    pourType: project.pourType,
    pourTypeLabel: project.pourType ? (pourTypeLabels[project.pourType] ?? project.pourType) : null,
    placementMethod: project.placementMethod,
    placementMethodLabel: project.placementMethod ? (placementMethodLabels[project.placementMethod] ?? project.placementMethod) : null,
    segment: project.segment,
    segmentLabel: project.segment ? (segmentLabels[project.segment] ?? project.segment) : null,
    defaultMixId: project.defaultMixId,
    defaultMixName: defaultMix?.name ?? null,
    estimatedVolumeYd: project.estimatedVolumeYd,
    deliveredVolumeYd: project.deliveredVolumeYd,
    volumeProgressLabel,
    startDate: project.startDate,
    estimatedEndDate: project.estimatedEndDate,
    dateRangeLabel,
    preferredDeliveryWindow: project.preferredDeliveryWindow,
    loadSpacingMin: project.loadSpacingMin,
    poNumber: project.poNumber,
    contractId: project.contractId,
    isDotJob: project.isDotJob,
    isPrevailingWage: project.isPrevailingWage,
    defaultPlantId: project.defaultPlantId,
    defaultPlantName: defaultPlant?.name ?? null,
    travelTimeMin: project.travelTimeMin,
    siteContactName: project.siteContactName,
    siteContactPhone: project.siteContactPhone,
    salesRepId: project.salesRepId,
    notes: project.notes,
    lastUpdateLabel: formatLastUpdate(project.updatedAt),
  };
}

export function useProjects(catalogInput?: ProjectCatalogQueryInput) {
  const utils = trpc.useUtils();

  // Server-side paginated catalog query (used when catalogInput is provided)
  const catalogQuery = trpc.project.listCatalog.useQuery(
    catalogInput ?? { page: 1, pageSize: 50 },
    {
      placeholderData: (previousData) => previousData,
      enabled: !!catalogInput,
    },
  );

  // Full list for summary metrics (lightweight — no filters)
  const allProjectsQuery = trpc.project.list.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  const customersQuery = trpc.customer.list.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();
  const mixesQuery = trpc.mix.list.useQuery();
  const extrasQuery = trpc.extra.list.useQuery();
  const additivesQuery = trpc.additive.list.useQuery();

  const createProjectMut = trpc.project.create.useMutation({
    onSuccess: () => {
      utils.project.list.invalidate();
      utils.project.listCatalog.invalidate();
      utils.customer.list.invalidate(); // project count may change
    },
  });
  const updateProjectMut = trpc.project.update.useMutation({
    onSuccess: () => {
      utils.project.list.invalidate();
      utils.project.listCatalog.invalidate();
    },
  });
  const deleteProjectMut = trpc.project.delete.useMutation({
    onSuccess: () => {
      utils.project.list.invalidate();
      utils.project.listCatalog.invalidate();
      utils.customer.list.invalidate();
    },
  });

  const customerLookup = new Map<string, Customer>();
  for (const c of customersQuery.data ?? []) {
    customerLookup.set(c.id, c);
  }

  const plantLookup = new Map<string, Plant>();
  for (const p of plantsQuery.data ?? []) {
    plantLookup.set(p.id, p);
  }

  const mixLookup = new Map<string, Mix>();
  for (const m of mixesQuery.data ?? []) {
    mixLookup.set(m.id, m);
  }

  // Paginated items from server
  const catalogItems: ProjectConfigViewModel[] = (catalogQuery.data?.items ?? []).map((p) =>
    mapProjectToViewModel(p, customerLookup, plantLookup, mixLookup),
  );

  // All items for summary metrics
  const allProjects: ProjectConfigViewModel[] = (allProjectsQuery.data ?? []).map((p) =>
    mapProjectToViewModel(p, customerLookup, plantLookup, mixLookup),
  );

  return {
    // Catalog (paginated, filtered by server)
    projects: catalogInput ? catalogItems : allProjects,
    // Unfiltered list for summary metrics
    allProjects,
    customers: customersQuery.data ?? [],
    plants: plantsQuery.data ?? [],
    mixes: mixesQuery.data ?? [],
    extras: extrasQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    // Pagination metadata from server
    page: catalogQuery.data?.page ?? 1,
    pageSize: catalogQuery.data?.pageSize ?? 50,
    totalItems: catalogQuery.data?.totalItems ?? 0,
    totalPages: catalogQuery.data?.totalPages ?? 1,
    hasPrevious: catalogQuery.data?.hasPrevious ?? false,
    hasNext: catalogQuery.data?.hasNext ?? false,
    isFetching: catalogQuery.isFetching,
    // Loading / error
    isLoading: catalogInput
      ? catalogQuery.isLoading
      : allProjectsQuery.isLoading || customersQuery.isLoading || plantsQuery.isLoading || mixesQuery.isLoading,
    error: catalogQuery.error ?? allProjectsQuery.error ?? customersQuery.error ?? plantsQuery.error ?? mixesQuery.error,
    // Mutations
    addProject: (input: ProjectCreateInput) => createProjectMut.mutateAsync(input),
    updateProject: (projectId: string, input: ProjectUpdateInput) =>
      updateProjectMut.mutateAsync({ projectId, ...input }),
    deleteProject: (projectId: string) => deleteProjectMut.mutateAsync({ projectId }),
  };
}
