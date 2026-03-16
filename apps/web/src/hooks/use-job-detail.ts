import type { Job, JobConfigViewModel, JobUpdateInput, Mix, Plant } from "@dcop/types";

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

function mapJob(
  job: Job,
  customerName: string,
  plantLookup: Map<string, Plant>,
  mixLookup: Map<string, Mix>,
): JobConfigViewModel {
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
    customerName,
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

export function useJobDetail(jobId: string) {
  const utils = trpc.useUtils();

  const jobQuery = trpc.job.getById.useQuery(
    { jobId },
    { enabled: !!jobId },
  );
  const plantsQuery = trpc.plant.list.useQuery();
  const mixesQuery = trpc.mix.list.useQuery();

  // Get customer name for the job
  const jobData = jobQuery.data ?? null;
  const customerQuery = trpc.customer.getById.useQuery(
    { customerId: jobData?.customerId ?? "" },
    { enabled: !!jobData?.customerId },
  );

  const updateJobMut = trpc.job.update.useMutation({
    onSuccess: () => {
      utils.job.getById.invalidate({ jobId });
      utils.job.list.invalidate();
    },
  });

  const plantLookup = new Map<string, Plant>();
  for (const p of plantsQuery.data ?? []) {
    plantLookup.set(p.id, p);
  }

  const mixLookup = new Map<string, Mix>();
  for (const m of mixesQuery.data ?? []) {
    mixLookup.set(m.id, m);
  }

  const customerName = customerQuery.data?.name ?? "Unknown";

  const job: JobConfigViewModel | null = jobData
    ? mapJob(jobData, customerName, plantLookup, mixLookup)
    : null;

  return {
    job,
    customer: customerQuery.data ?? null,
    plants: plantsQuery.data ?? [],
    mixes: mixesQuery.data ?? [],
    isLoading: jobQuery.isLoading || plantsQuery.isLoading || mixesQuery.isLoading || customerQuery.isLoading,
    error: jobQuery.error || plantsQuery.error || mixesQuery.error || customerQuery.error,
    updateJob: (input: JobUpdateInput) =>
      updateJobMut.mutateAsync({ jobId, ...input }),
  };
}
