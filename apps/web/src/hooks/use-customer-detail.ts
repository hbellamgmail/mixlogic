import type { Customer, CustomerConfigViewModel, CustomerUpdateInput, Job, JobConfigViewModel, Plant } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate, formatAddress } from "@/lib/format";

const customerTypeLabels: Record<string, string> = {
  general_contractor: "General Contractor",
  subcontractor: "Subcontractor",
  homeowner: "Homeowner",
  government: "Government",
  developer: "Developer",
  commercial_other: "Commercial Other",
};

const statusToneMap: Record<string, "success" | "warning" | "neutral" | "info"> = {
  active: "success",
  hold: "warning",
  inactive: "neutral",
  prospect: "info",
};

const creditStatusToneMap: Record<string, "success" | "info" | "danger" | "warning"> = {
  approved: "success",
  cod_only: "info",
  hold: "danger",
  pending: "warning",
};

const paymentTermsLabels: Record<string, string> = {
  cod: "COD",
  net_7: "Net 7",
  net_10: "Net 10",
  net_15: "Net 15",
  net_30: "Net 30",
  net_45: "Net 45",
  net_60: "Net 60",
};

const priorityTierLabels: Record<string, string> = {
  strategic: "Strategic",
  key: "Key",
  standard: "Standard",
  small: "Small",
};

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

function mapCustomer(
  customer: Customer,
  plantLookup: Map<string, Plant>,
  jobCount: number,
): CustomerConfigViewModel {
  const defaultPlant = customer.defaultPlantId ? plantLookup.get(customer.defaultPlantId) : null;

  return {
    id: customer.id,
    externalId: customer.externalId,
    code: customer.code,
    name: customer.name,
    dba: customer.dba,
    status: customer.status,
    statusTone: statusToneMap[customer.status] ?? "neutral",
    customerType: customer.customerType,
    customerTypeLabel: customerTypeLabels[customer.customerType] ?? customer.customerType,
    creditStatus: customer.creditStatus,
    creditStatusTone: creditStatusToneMap[customer.creditStatus] ?? "neutral",
    paymentTerms: customer.paymentTerms,
    paymentTermsLabel: paymentTermsLabels[customer.paymentTerms] ?? customer.paymentTerms,
    priorityTier: customer.priorityTier,
    priorityTierLabel: priorityTierLabels[customer.priorityTier] ?? customer.priorityTier,
    creditLimit: customer.creditLimit,
    creditUsed: customer.creditUsed,
    overdueAmount: customer.overdueAmount,
    taxExempt: customer.taxExempt,
    poRequired: customer.poRequired,
    phone: customer.phone,
    email: customer.email,
    website: customer.website,
    billingAddress: customer.billingAddress,
    billingAddressLabel: formatAddress(customer.billingAddress),
    mailingAddress: customer.mailingAddress,
    defaultPlantId: customer.defaultPlantId,
    defaultPlantName: defaultPlant?.name ?? null,
    salesRepId: customer.salesRepId,
    parentCustomerId: customer.parentCustomerId,
    taxExemptCertNo: customer.taxExemptCertNo,
    taxExemptExpiry: customer.taxExemptExpiry,
    ytdVolumeYd: customer.ytdVolumeYd,
    lifetimeVolumeYd: customer.lifetimeVolumeYd,
    avgMarginPct: customer.avgMarginPct,
    avgSiteWaitMin: customer.avgSiteWaitMin,
    jobCount,
    notes: customer.notes,
    lastUpdateLabel: formatLastUpdate(customer.updatedAt),
  };
}

function mapJob(
  job: Job,
  customerName: string,
  plantLookup: Map<string, Plant>,
): JobConfigViewModel {
  const defaultPlant = job.defaultPlantId ? plantLookup.get(job.defaultPlantId) : null;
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
    defaultMixName: null, // Would need mix lookup — omitted for customer-detail context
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

export function useCustomerDetail(customerId: string) {
  const utils = trpc.useUtils();

  const customerQuery = trpc.customer.getById.useQuery(
    { customerId },
    { enabled: !!customerId },
  );
  const jobsQuery = trpc.job.listByCustomer.useQuery(
    { customerId },
    { enabled: !!customerId },
  );
  const plantsQuery = trpc.plant.list.useQuery();

  const updateCustomerMut = trpc.customer.update.useMutation({
    onSuccess: () => {
      utils.customer.getById.invalidate({ customerId });
      utils.customer.list.invalidate();
    },
  });

  const plantLookup = new Map<string, Plant>();
  for (const plant of plantsQuery.data ?? []) {
    plantLookup.set(plant.id, plant);
  }

  const jobs = jobsQuery.data ?? [];
  const customerData = customerQuery.data ?? null;
  const customerName = customerData?.name ?? "";

  const customer: CustomerConfigViewModel | null = customerData
    ? mapCustomer(customerData, plantLookup, jobs.length)
    : null;

  const jobViewModels: JobConfigViewModel[] = jobs.map((j) =>
    mapJob(j, customerName, plantLookup),
  );

  return {
    customer,
    jobs: jobViewModels,
    plants: plantsQuery.data ?? [],
    isLoading: customerQuery.isLoading || jobsQuery.isLoading || plantsQuery.isLoading,
    error: customerQuery.error || jobsQuery.error || plantsQuery.error,
    updateCustomer: (input: CustomerUpdateInput) =>
      updateCustomerMut.mutateAsync({ customerId, ...input }),
  };
}
