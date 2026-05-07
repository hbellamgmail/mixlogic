import type {
  Additive, Customer, Extra, Mix, Order, OrderLine, OrderListViewModel, Plant, Project, UiTone,
} from "@dcop/types";

import { formatLastUpdate, formatTime } from "@/lib/format";

/* ------------------------------------------------------------------ */
/*  Label maps                                                         */
/* ------------------------------------------------------------------ */

const orderStatusToneMap: Record<string, UiTone> = {
  draft: "neutral",
  scheduled: "info",
  in_progress: "info",
  completed: "success",
  invoiced: "neutral",
  cancelled: "danger",
};

const priorityToneMap: Record<string, UiTone> = {
  normal: "neutral",
  rush: "warning",
  hot_load: "danger",
};

export const pourTypeLabels: Record<string, string> = {
  flatwork: "Flatwork",
  structural: "Structural",
  foundation: "Foundation",
  walls: "Walls",
  paving: "Paving",
  grout: "Grout",
  other: "Other",
};

export const placementMethodLabels: Record<string, string> = {
  direct: "Direct",
  boom_pump: "Boom Pump",
  line_pump: "Line Pump",
  conveyor: "Conveyor",
  bucket: "Bucket",
  other: "Other",
};

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

export function mapOrderToViewModel(
  order: Order,
  customerLookup: Map<string, Customer>,
  projectLookup: Map<string, Project>,
  mixLookup: Map<string, Mix>,
  additiveLookup: Map<string, Additive>,
  ticketCountMap: Map<string, number> | Record<string, number>,
  timezone?: string | null,
  plantLookup?: Map<string, Plant>,
  /** Active order_lines for this order (optional — list views can omit). */
  orderLines: OrderLine[] = [],
  extraLookup: Map<string, Extra> = new Map(),
): OrderListViewModel {
  const customer = customerLookup.get(order.customerId);
  const project = projectLookup.get(order.projectId);
  const plant = plantLookup ? plantLookup.get(order.plantId) : null;

  const primaryLines = orderLines.filter((l) => l.lineType === "primary" && l.status !== "cancelled");
  const primaryLine = primaryLines[0];
  const primaryMixNames = primaryLines.map((line) => {
    const mix = mixLookup.get(line.productId);
    return mix ? `${mix.code} — ${mix.name}` : line.productId;
  });
  const additiveLines = orderLines.filter((l) => l.lineType === "additive" && l.status !== "cancelled");
  const extraLines = orderLines.filter((l) => l.lineType === "extra" && l.status !== "cancelled");

  const fillPct =
    order.quantityOrdered > 0
      ? Math.round((order.quantityDelivered / order.quantityOrdered) * 100)
      : 0;

  const ticketCount = ticketCountMap instanceof Map
    ? ticketCountMap.get(order.id) ?? 0
    : ticketCountMap[order.id] ?? 0;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    externalId: order.externalId,
    businessLine: order.businessLine,
    orderType: order.orderType,
    status: order.status,
    statusTone: orderStatusToneMap[order.status] ?? "neutral",
    priority: order.priority,
    priorityTone: priorityToneMap[order.priority] ?? "neutral",

    customerId: order.customerId,
    customerName: customer?.name ?? "Unknown",
    projectId: order.projectId,
    projectCode: project?.code ?? null,
    projectName: project?.name ?? null,
    plantId: order.plantId,
    plantName: plant?.name ?? null,
    primaryMixId: primaryLine?.productId ?? null,
    primaryMixName: primaryMixNames.length > 0 ? primaryMixNames.join(", ") : null,
    additiveIds: additiveLines.map((l) => l.productId),
    additiveNames: additiveLines.map((l) => additiveLookup.get(l.productId)?.name ?? l.productId),
    extraIds: extraLines.map((l) => l.productId),
    extraNames: extraLines.map((l) => extraLookup.get(l.productId)?.name ?? l.productId),

    quantityOrdered: order.quantityOrdered,
    quantityDelivered: order.quantityDelivered,
    quantityUnit: order.quantityUnit,
    fillPct,
    fillPctLabel: `${fillPct}%`,
    loadSize: order.loadSize,
    loadSpacingMin: order.loadSpacingMin,

    pourType: order.pourType,
    pourTypeLabel: order.pourType ? (pourTypeLabels[order.pourType] ?? order.pourType) : null,
    placementMethod: order.placementMethod,
    placementMethodLabel: order.placementMethod
      ? (placementMethodLabels[order.placementMethod] ?? order.placementMethod)
      : null,

    deliveryDate: order.deliveryDate,
    requestedTime: order.requestedTime,
    requestedTimeLabel: formatTime(order.requestedTime, timezone),

    siteContactName: order.siteContactName,
    siteContactPhone: order.siteContactPhone,

    poNumber: order.poNumber,
    quoteId: order.quoteId,
    specialInstructions: order.specialInstructions,

    createdBy: order.createdBy,
    copilotConfidence: order.copilotConfidence,

    notes: order.notes,

    releasedAt: order.releasedAt,
    heldAt: order.heldAt,

    ticketCount,
    lastUpdateLabel: formatLastUpdate(order.updatedAt),
  };
}
