import type { Customer, Job, JobCatalogQueryInput, JobConfigViewModel, JobCreateInput, JobUpdateInput, Mix, Plant } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate, formatAddress } from "@/lib/format";

const jobStatusToneMap: Record<string, "success" | "neutral" | "warning" | "danger"> = {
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

function mapJobToViewModel(
  job: Job,
  customerLookup: Map<string, Customer>,
  plantLookup: Map<string, Plant>,
  mixLookup: Map<string, Mix>,
): JobConfigViewModel {
  const customer = customerLookup.get(job.customerId);
  const defaultPlant = job.defaultPlantId ? plantLookup.get(job.defaultPlantId) : null;
  const defaultMix = job.defaultMixId ? mixLookup.get(job.defaultMixId) : null;
  const delivered = job.deliveredVolumeYd;
  const estimated = job.estimatedVolumeYd;
  const volumeProgressLabel = estimated
    ? `${delivered.toLocaleString()} / ${estimated.toLocaleString()} yd\u00B3`
    : `${delivered.toLocaleString()} yd\u00B3`;
  const dateRangeLabel =
    job.startDate && job.estimatedEndDate
      ? `${job.startDate} \u2013 ${job.estimatedEndDate}`
      : job.startDate ?? null;

  return {
    id: job.id,
    externalId: job.externalId,
    code: job.code,
    name: job.name,
    customerId: job.customerId,
    customerName: customer?.name ?? "Unknown",
    status: job.status,
    statusTone: jobStatusToneMap[job.status] ?? "neutral",
    siteAddress: job.siteAddress,
    siteAddressLabel: formatAddress(job.siteAddress) ?? "",
    county: job.county,
    lat: job.lat,
    lng: job.lng,
    accessNotes: job.accessNotes,
    maxTruckSize: job.maxTruckSize,
    pourType: job.pourType,
    pourTypeLabel: job.pourType ? (pourTypeLabels[job.pourType] ?? job.pourType) : null,
    placementMethod: job.placementMethod,
    placementMethodLabel: job.placementMethod ? (placementMethodLabels[job.placementMethod] ?? job.placementMethod) : null,
    segment: job.segment,
    segmentLabel: job.segment ? (segmentLabels[job.segment] ?? job.segment) : null,
    defaultMixId: job.defaultMixId,
    defaultMixName: defaultMix?.name ?? null,
    estimatedVolumeYd: job.estimatedVolumeYd,
    deliveredVolumeYd: job.deliveredVolumeYd,
    volumeProgressLabel,
    startDate: job.startDate,
    estimatedEndDate: job.estimatedEndDate,
    dateRangeLabel,
    preferredDeliveryWindow: job.preferredDeliveryWindow,
    loadSpacingMin: job.loadSpacingMin,
    poNumber: job.poNumber,
    contractId: job.contractId,
    isDotJob: job.isDotJob,
    isPrevailingWage: job.isPrevailingWage,
    defaultPlantId: job.defaultPlantId,
    defaultPlantName: defaultPlant?.name ?? null,
    travelTimeMin: job.travelTimeMin,
    siteContactName: job.siteContactName,
    siteContactPhone: job.siteContactPhone,
    salesRepId: job.salesRepId,
    notes: job.notes,
    lastUpdateLabel: formatLastUpdate(job.updatedAt),
  };
}

export function useJobs(catalogInput?: JobCatalogQueryInput) {
  const utils = trpc.useUtils();

  // Server-side paginated catalog query (used when catalogInput is provided)
  const catalogQuery = trpc.job.listCatalog.useQuery(
    catalogInput ?? { page: 1, pageSize: 50 },
    {
      placeholderData: (previousData) => previousData,
      enabled: !!catalogInput,
    },
  );

  // Full list for summary metrics (lightweight — no filters)
  const allJobsQuery = trpc.job.list.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  const customersQuery = trpc.customer.list.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();
  const mixesQuery = trpc.mix.list.useQuery();

  const createJobMut = trpc.job.create.useMutation({
    onSuccess: () => {
      utils.job.list.invalidate();
      utils.job.listCatalog.invalidate();
      utils.customer.list.invalidate(); // job count may change
    },
  });
  const updateJobMut = trpc.job.update.useMutation({
    onSuccess: () => {
      utils.job.list.invalidate();
      utils.job.listCatalog.invalidate();
    },
  });
  const deleteJobMut = trpc.job.delete.useMutation({
    onSuccess: () => {
      utils.job.list.invalidate();
      utils.job.listCatalog.invalidate();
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
  const catalogItems: JobConfigViewModel[] = (catalogQuery.data?.items ?? []).map((j) =>
    mapJobToViewModel(j, customerLookup, plantLookup, mixLookup),
  );

  // All items for summary metrics
  const allJobs: JobConfigViewModel[] = (allJobsQuery.data ?? []).map((j) =>
    mapJobToViewModel(j, customerLookup, plantLookup, mixLookup),
  );

  return {
    // Catalog (paginated, filtered by server)
    jobs: catalogInput ? catalogItems : allJobs,
    // Unfiltered list for summary metrics
    allJobs,
    customers: customersQuery.data ?? [],
    plants: plantsQuery.data ?? [],
    mixes: mixesQuery.data ?? [],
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
      : allJobsQuery.isLoading || customersQuery.isLoading || plantsQuery.isLoading || mixesQuery.isLoading,
    error: catalogQuery.error ?? allJobsQuery.error ?? customersQuery.error ?? plantsQuery.error ?? mixesQuery.error,
    // Mutations
    addJob: (input: JobCreateInput) => createJobMut.mutateAsync(input),
    updateJob: (jobId: string, input: JobUpdateInput) =>
      updateJobMut.mutateAsync({ jobId, ...input }),
    deleteJob: (jobId: string) => deleteJobMut.mutateAsync({ jobId }),
  };
}
