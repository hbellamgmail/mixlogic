import type {
  Additive,
  Extra,
  Mix,
  Plant,
  Project,
  ProjectConfigViewModel,
  ProjectLine,
  ProjectLineCreateInput,
  ProjectLineUpdateInput,
  ProjectLineViewModel,
  ProjectUpdateInput,
  UiTone,
} from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate, formatAddress, formatCurrency } from "@/lib/format";

const lineStatusToneMap: Record<string, UiTone> = {
  active: "success",
  fulfilled: "neutral",
  cancelled: "danger",
};

const sourceBadgeLabel: Record<string, string> = {
  base: "from base",
  area: "from area",
  plant: "from plant",
  customer: "from customer",
  override: "(project negotiated)",
};

function mapProjectLine(
  line: ProjectLine,
  productName: string,
  productCode: string | null,
): ProjectLineViewModel {
  const remainingQty = line.committedQty != null ? Math.max(0, line.committedQty - line.deliveredQty) : null;
  const fillPct = line.committedQty != null && line.committedQty > 0
    ? Math.round((line.deliveredQty / line.committedQty) * 100)
    : null;
  const committedTotal = line.committedQty != null ? line.committedQty * line.committedUnitPrice : null;
  return {
    id: line.id,
    projectId: line.projectId,
    lineNo: line.lineNo,
    lineType: line.lineType,
    productId: line.productId,
    productCode,
    productName,
    committedQty: line.committedQty,
    committedUnit: line.committedUnit,
    committedUnitPrice: line.committedUnitPrice,
    committedUnitPriceLabel: formatCurrency(line.committedUnitPrice),
    committedTotal,
    committedTotalLabel: committedTotal != null ? formatCurrency(committedTotal) : "—",
    deliveredQty: line.deliveredQty,
    deliveredQtyLabel: `${line.deliveredQty.toLocaleString()} ${line.committedUnit}`,
    remainingQty,
    fillPct,
    status: line.status,
    statusTone: lineStatusToneMap[line.status] ?? "neutral",
    sourcePriceScope: line.sourcePriceScope,
    sourceBadgeLabel: line.sourcePriceScope ? (sourceBadgeLabel[line.sourcePriceScope] ?? null) : null,
    notes: line.notes,
  };
}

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

function mapProject(
  project: Project,
  customerName: string,
  plantLookup: Map<string, Plant>,
  mixLookup: Map<string, Mix>,
): ProjectConfigViewModel {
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

export function useProjectDetail(projectId: string) {
  const utils = trpc.useUtils();

  const projectQuery = trpc.project.getById.useQuery(
    { projectId },
    { enabled: !!projectId },
  );
  const plantsQuery = trpc.plant.list.useQuery();
  const mixesQuery = trpc.mix.list.useQuery();
  const extrasQuery = trpc.extra.list.useQuery();
  const additivesQuery = trpc.additive.list.useQuery();
  const linesQuery = trpc.project.listLines.useQuery(
    { projectId },
    { enabled: !!projectId },
  );
  const lineHistoryQuery = trpc.project.lineHistory.useQuery(
    { projectId },
    { enabled: !!projectId },
  );

  // Get customer name for the project
  const projectData = projectQuery.data ?? null;
  const customerQuery = trpc.customer.getById.useQuery(
    { customerId: projectData?.customerId ?? "" },
    { enabled: !!projectData?.customerId },
  );

  const invalidateAll = () => {
    utils.project.getById.invalidate({ projectId });
    utils.project.list.invalidate();
    utils.project.listLines.invalidate({ projectId });
    utils.project.lineHistory.invalidate({ projectId });
  };

  const updateProjectMut = trpc.project.update.useMutation({
    onSuccess: invalidateAll,
  });
  const addLineMut = trpc.project.addLine.useMutation({ onSuccess: invalidateAll });
  const updateLineMut = trpc.project.updateLine.useMutation({ onSuccess: invalidateAll });
  const cancelLineMut = trpc.project.cancelLine.useMutation({ onSuccess: invalidateAll });

  const plantLookup = new Map<string, Plant>();
  for (const p of plantsQuery.data ?? []) {
    plantLookup.set(p.id, p);
  }

  const mixLookup = new Map<string, Mix>();
  for (const m of mixesQuery.data ?? []) {
    mixLookup.set(m.id, m);
  }

  const extraLookup = new Map<string, Extra>();
  for (const e of (extrasQuery.data ?? []) as Extra[]) extraLookup.set(e.id, e);
  const additiveLookup = new Map<string, Additive>();
  for (const a of (additivesQuery.data ?? []) as Additive[]) additiveLookup.set(a.id, a);

  const customerName = customerQuery.data?.name ?? "Unknown";

  const project: ProjectConfigViewModel | null = projectData
    ? mapProject(projectData, customerName, plantLookup, mixLookup)
    : null;

  const lines: ProjectLineViewModel[] = (linesQuery.data ?? []).map((line) => {
    let name = line.productId;
    let code: string | null = null;
    if (line.lineType === "mix") {
      const m = mixLookup.get(line.productId);
      if (m) { name = m.name; code = m.code; }
    } else if (line.lineType === "extra") {
      const e = extraLookup.get(line.productId);
      if (e) { name = e.name; code = e.code; }
    } else {
      const a = additiveLookup.get(line.productId);
      if (a) { name = a.name; code = a.code; }
    }
    return mapProjectLine(line, name, code);
  });

  return {
    project,
    customer: customerQuery.data ?? null,
    plants: plantsQuery.data ?? [],
    mixes: mixesQuery.data ?? [],
    extras: extrasQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    lines,
    lineHistory: lineHistoryQuery.data ?? [],
    isLoading: projectQuery.isLoading || plantsQuery.isLoading || mixesQuery.isLoading || customerQuery.isLoading,
    error: projectQuery.error || plantsQuery.error || mixesQuery.error || customerQuery.error,
    updateProject: (input: ProjectUpdateInput) =>
      updateProjectMut.mutateAsync({ projectId, ...input }),
    addLine: (line: ProjectLineCreateInput, reason?: string) =>
      addLineMut.mutateAsync({ projectId, line, reason }),
    updateLine: (lineId: string, changes: ProjectLineUpdateInput) =>
      updateLineMut.mutateAsync({ lineId, changes }),
    cancelLine: (lineId: string, reason: string) =>
      cancelLineMut.mutateAsync({ lineId, reason }),
  };
}
