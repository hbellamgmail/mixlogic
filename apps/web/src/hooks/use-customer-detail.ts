import type { Customer, CustomerConfigViewModel, CustomerUpdateInput, Plant, Project, ProjectConfigViewModel } from "@dcop/types";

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

function mapCustomer(
  customer: Customer,
  plantLookup: Map<string, Plant>,
  projectCount: number,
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
    projectCount,
    notes: customer.notes,
    lastUpdateLabel: formatLastUpdate(customer.updatedAt),
  };
}

function mapProject(
  project: Project,
  customerName: string,
  plantLookup: Map<string, Plant>,
): ProjectConfigViewModel {
  const defaultPlant = project.defaultPlantId ? plantLookup.get(project.defaultPlantId) : null;
  const delivered = project.deliveredVolumeYd;
  const estimated = project.estimatedVolumeYd;
  const volumeProgressLabel = estimated
    ? `${delivered.toLocaleString()} / ${estimated.toLocaleString()} yd\u00B3`
    : `${delivered.toLocaleString()} yd\u00B3`;
  const dateRangeLabel =
    project.startDate && project.estimatedEndDate
      ? `${project.startDate} \u2013 ${project.estimatedEndDate}`
      : project.startDate ?? null;

  return {
    id: project.id,
    externalId: project.externalId,
    code: project.code,
    name: project.name,
    customerId: project.customerId,
    customerName,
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
    defaultMixName: null, // Would need mix lookup — omitted for customer-detail context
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

export function useCustomerDetail(customerId: string) {
  const utils = trpc.useUtils();

  const customerQuery = trpc.customer.getById.useQuery(
    { customerId },
    { enabled: !!customerId },
  );
  const projectsQuery = trpc.project.listByCustomer.useQuery(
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

  const projects = projectsQuery.data ?? [];
  const customerData = customerQuery.data ?? null;
  const customerName = customerData?.name ?? "";

  const customer: CustomerConfigViewModel | null = customerData
    ? mapCustomer(customerData, plantLookup, projects.length)
    : null;

  const projectViewModels: ProjectConfigViewModel[] = projects.map((p) =>
    mapProject(p, customerName, plantLookup),
  );

  return {
    customer,
    projects: projectViewModels,
    plants: plantsQuery.data ?? [],
    isLoading: customerQuery.isLoading || projectsQuery.isLoading || plantsQuery.isLoading,
    error: customerQuery.error || projectsQuery.error || plantsQuery.error,
    updateCustomer: (input: CustomerUpdateInput) =>
      updateCustomerMut.mutateAsync({ customerId, ...input }),
  };
}
