import type { TicketOutcomeType, TicketStatus } from "./entities";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type PlannedLoadStatus =
  | "planned"
  | "dispatched"
  | "in_progress"
  | "completed"
  | "cancelled";

export interface PlannedLoad {
  loadNumber: number;
  totalLoads: number;
  displayLabel: string;
  isReplacement: boolean;
  primaryOrderLineId: string | null;
  mixId: string | null;
  mixLabel: string | null;
  lineLoadNumber: number;
  lineTotalLoads: number;
  lineDisplayLabel: string;
  quantityYd: number;
  /** When the truck should arrive at the job site. */
  plannedArriveTime: Date;
  /** Derived status based on the matching ticket (if any). */
  status: PlannedLoadStatus;
  /** Ticket ID if this load has been dispatched. */
  ticketId: string | null;
  /** Ticket number if dispatched. */
  ticketNumber: string | null;
  /** Raw ticket status if dispatched. */
  ticketStatus: TicketStatus | null;
  /** If this load had a cancelled/voided ticket, reference it for display. */
  cancelledTicketId: string | null;
  cancelledTicketNumber: string | null;
}

export interface LoadPlanInput {
  quantityOrdered: number;
  fulfilledQuantity: number;
  loadSize: number | null;
  loadSpacingMin: number | null;
  requestedTime: Date;
  primaryLines?: LoadPlanPrimaryLineInput[];
}

export interface LoadPlanPrimaryLineInput {
  primaryOrderLineId: string;
  mixId: string | null;
  mixLabel: string | null;
  quantityOrdered: number;
  fulfilledQuantity: number;
  sortOrder: number;
}

export interface LoadPlanTicketInfo {
  id: string;
  ticketNumber: string;
  loadNumber: number | null;
  primaryOrderLineId?: string | null;
  status: TicketStatus;
  quantityYd: number;
  outcomeType: TicketOutcomeType | null;
  voidedAt: Date | null;
}

export interface LoadPlanResult {
  loads: PlannedLoad[];
  totalLoads: number;
  totalQuantity: number;
  effectiveLoadSize: number;
  effectiveSpacing: number;
  dispatchedCount: number;
  remainingCount: number;
}

/* ------------------------------------------------------------------ */
/*  Defaults                                                           */
/* ------------------------------------------------------------------ */

export const DEFAULT_LOAD_SIZE_YD = 10;
export const DEFAULT_LOAD_SPACING_MIN = 15;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const DISPATCHED_ONLY_STATUSES: ReadonlySet<string> = new Set([
  "scheduled", "assigned",
]);

function isCancelledLoad(ticket: Pick<LoadPlanTicketInfo, "outcomeType">): boolean {
  return ticket.outcomeType === "cancelled";
}

function isPipelineTicket(ticket: Pick<LoadPlanTicketInfo, "status" | "outcomeType" | "voidedAt">): boolean {
  return !ticket.voidedAt && ticket.outcomeType === null && ticket.status !== "completed";
}

function deriveLoadStatus(ticket: Pick<LoadPlanTicketInfo, "status" | "outcomeType">): PlannedLoadStatus {
  if (isCancelledLoad(ticket)) return "cancelled";
  if (ticket.status === "completed") return "completed";
  if (DISPATCHED_ONLY_STATUSES.has(ticket.status)) return "dispatched";
  return "in_progress";
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

interface ResolvedPrimaryLine {
  primaryOrderLineId: string | null;
  mixId: string | null;
  mixLabel: string | null;
  quantityOrdered: number;
  fulfilledQuantity: number;
  sortOrder: number;
}

interface LoadDefinition {
  loadNumber: number;
  isReplacement: boolean;
  primaryLine: ResolvedPrimaryLine;
  lineLoadNumber: number;
  lineTotalLoads: number;
  lineDisplayLabel: string;
  quantityYd: number;
  replacementIndex: number;
}

function resolvePrimaryLines(input: LoadPlanInput): ResolvedPrimaryLine[] {
  const explicitLines = (input.primaryLines ?? [])
    .filter((line) => line.quantityOrdered > 0)
    .map((line) => ({
      primaryOrderLineId: line.primaryOrderLineId,
      mixId: line.mixId,
      mixLabel: line.mixLabel,
      quantityOrdered: line.quantityOrdered,
      fulfilledQuantity: Math.max(0, line.fulfilledQuantity),
      sortOrder: line.sortOrder,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (explicitLines.length > 0) return explicitLines;

  if (input.quantityOrdered <= 0) return [];

  return [{
    primaryOrderLineId: null,
    mixId: null,
    mixLabel: null,
    quantityOrdered: input.quantityOrdered,
    fulfilledQuantity: Math.max(0, input.fulfilledQuantity),
    sortOrder: 1,
  }];
}

function ticketBelongsToLine(
  ticket: Pick<LoadPlanTicketInfo, "primaryOrderLineId">,
  line: Pick<ResolvedPrimaryLine, "primaryOrderLineId">,
  lineCount: number,
): boolean {
  if (!ticket.primaryOrderLineId) return lineCount === 1 || line.primaryOrderLineId == null;
  if (line.primaryOrderLineId == null) return lineCount === 1;
  return ticket.primaryOrderLineId === line.primaryOrderLineId;
}

function ticketForDefinition(
  ticketsByLoad: Map<number, LoadPlanTicketInfo>,
  definition: LoadDefinition,
  lineCount: number,
): LoadPlanTicketInfo | null {
  const ticket = ticketsByLoad.get(definition.loadNumber) ?? null;
  if (!ticket) return null;
  return ticketBelongsToLine(ticket, definition.primaryLine, lineCount) ? ticket : null;
}

/* ------------------------------------------------------------------ */
/*  Core function                                                      */
/* ------------------------------------------------------------------ */

/**
 * Compute a load schedule from an order's fields and its existing tickets.
 *
 * Pure function — no DB, no side effects. Safe to run on both server and client.
 */
export function computeLoadPlan(
  input: LoadPlanInput,
  tickets: LoadPlanTicketInfo[],
): LoadPlanResult {
  const effectiveLoadSize = Math.max(1, input.loadSize ?? DEFAULT_LOAD_SIZE_YD);
  const effectiveSpacing = input.loadSpacingMin ?? DEFAULT_LOAD_SPACING_MIN;
  const primaryLines = resolvePrimaryLines(input);
  const highestExistingLoadNumber = tickets.reduce(
    (max, ticket) => Math.max(max, ticket.loadNumber ?? 0),
    0,
  );

  // Build two maps: active tickets and cancelled tickets by loadNumber.
  // Cancelled loads remain historical rows; replacement loads are modeled as extra rows.
  const activeByLoad = new Map<number, LoadPlanTicketInfo>();
  const cancelledByLoad = new Map<number, LoadPlanTicketInfo>();

  for (const t of tickets) {
    if (t.loadNumber == null) continue;
    if (isCancelledLoad(t)) {
      cancelledByLoad.set(t.loadNumber, t);
    } else {
      activeByLoad.set(t.loadNumber, t);
    }
  }

  const baseDefinitions: LoadDefinition[] = [];
  let nextLoadNumber = 1;
  for (const line of primaryLines) {
    const lineTotalLoads = Math.ceil(line.quantityOrdered / effectiveLoadSize);
    for (let lineLoadNumber = 1; lineLoadNumber <= lineTotalLoads; lineLoadNumber++) {
      const isLastLineLoad = lineLoadNumber === lineTotalLoads;
      const quantityYd = isLastLineLoad
        ? line.quantityOrdered - effectiveLoadSize * (lineTotalLoads - 1)
        : effectiveLoadSize;
      baseDefinitions.push({
        loadNumber: nextLoadNumber,
        isReplacement: false,
        primaryLine: line,
        lineLoadNumber,
        lineTotalLoads,
        lineDisplayLabel: `${lineLoadNumber}/${lineTotalLoads}`,
        quantityYd,
        replacementIndex: 0,
      });
      nextLoadNumber += 1;
    }
  }

  const totalLoads = baseDefinitions.length;
  const totalQuantity = primaryLines.reduce((sum, line) => sum + line.quantityOrdered, 0);
  const replacementDefinitions: LoadDefinition[] = [];
  let nextReplacementLoadNumber = totalLoads + 1;

  for (const line of primaryLines) {
    const lineBaseDefinitions = baseDefinitions.filter((definition) =>
      definition.primaryLine.primaryOrderLineId === line.primaryOrderLineId,
    );
    const lineTotalLoads = lineBaseDefinitions[0]?.lineTotalLoads ?? Math.ceil(line.quantityOrdered / effectiveLoadSize);
    const linePipelineQty = tickets.reduce((sum, ticket) => (
      sum + (
        isPipelineTicket(ticket) && ticketBelongsToLine(ticket, line, primaryLines.length)
          ? ticket.quantityYd
          : 0
      )
    ), 0);
    const basePlannedQty = lineBaseDefinitions.reduce((sum, definition) => {
      const hasExistingLoad =
        !!ticketForDefinition(activeByLoad, definition, primaryLines.length) ||
        !!ticketForDefinition(cancelledByLoad, definition, primaryLines.length);
      return sum + (hasExistingLoad ? 0 : definition.quantityYd);
    }, 0);
    const remainingAfterBaseCoverage = Math.max(
      0,
      line.quantityOrdered - line.fulfilledQuantity - linePipelineQty - basePlannedQty,
    );
    const extraLoadsNeeded = Math.ceil(remainingAfterBaseCoverage / effectiveLoadSize);

    for (let replacementIndex = 1; replacementIndex <= extraLoadsNeeded; replacementIndex++) {
      replacementDefinitions.push({
        loadNumber: nextReplacementLoadNumber,
        isReplacement: true,
        primaryLine: line,
        lineLoadNumber: lineTotalLoads + replacementIndex,
        lineTotalLoads,
        lineDisplayLabel: `R${replacementIndex}`,
        quantityYd: Math.max(
          0,
          Math.min(effectiveLoadSize, remainingAfterBaseCoverage - effectiveLoadSize * (replacementIndex - 1)),
        ),
        replacementIndex,
      });
      nextReplacementLoadNumber += 1;
    }
  }

  const definitions = [...baseDefinitions, ...replacementDefinitions];

  for (let loadNumber = nextReplacementLoadNumber; loadNumber <= highestExistingLoadNumber; loadNumber++) {
    const existingTicket = activeByLoad.get(loadNumber) ?? cancelledByLoad.get(loadNumber);
    if (!existingTicket) continue;
    const primaryLine =
      primaryLines.find((line) => ticketBelongsToLine(existingTicket, line, primaryLines.length)) ??
      primaryLines[0];
    if (!primaryLine) continue;
    const lineTotalLoads = Math.ceil(primaryLine.quantityOrdered / effectiveLoadSize);
    const replacementIndex = loadNumber - totalLoads;
    definitions.push({
      loadNumber,
      isReplacement: loadNumber > totalLoads,
      primaryLine,
      lineLoadNumber: lineTotalLoads + replacementIndex,
      lineTotalLoads,
      lineDisplayLabel: loadNumber > totalLoads ? `R${replacementIndex}` : `${loadNumber}/${totalLoads}`,
      quantityYd: existingTicket.quantityYd,
      replacementIndex,
    });
  }

  const loads: PlannedLoad[] = [];
  for (const definition of definitions) {
    const activeTicket = ticketForDefinition(activeByLoad, definition, primaryLines.length);
    const cancelledTicket = !activeTicket
      ? ticketForDefinition(cancelledByLoad, definition, primaryLines.length)
      : null;

    const quantityYd = definition.isReplacement
      ? (activeTicket?.quantityYd ?? cancelledTicket?.quantityYd ?? definition.quantityYd)
      : definition.quantityYd;

    const plannedArriveTime = addMinutes(input.requestedTime, (definition.loadNumber - 1) * effectiveSpacing);

    const status: PlannedLoadStatus = activeTicket
      ? deriveLoadStatus(activeTicket)
      : cancelledTicket
        ? "cancelled"
        : "planned";

    loads.push({
      loadNumber: definition.loadNumber,
      totalLoads,
      displayLabel: definition.isReplacement
        ? `R${definition.replacementIndex}`
        : `${definition.loadNumber}/${totalLoads}`,
      isReplacement: definition.isReplacement,
      primaryOrderLineId: definition.primaryLine.primaryOrderLineId,
      mixId: definition.primaryLine.mixId,
      mixLabel: definition.primaryLine.mixLabel,
      lineLoadNumber: definition.lineLoadNumber,
      lineTotalLoads: definition.lineTotalLoads,
      lineDisplayLabel: definition.lineDisplayLabel,
      quantityYd,
      plannedArriveTime,
      status,
      ticketId: activeTicket?.id ?? null,
      ticketNumber: activeTicket?.ticketNumber ?? null,
      ticketStatus: activeTicket?.status ?? null,
      cancelledTicketId: cancelledTicket?.id ?? null,
      cancelledTicketNumber: cancelledTicket?.ticketNumber ?? null,
    });
  }

  const dispatchedCount = loads.filter((load) => load.status !== "planned" && load.status !== "cancelled").length;
  const remainingCount = loads.filter((load) => load.status === "planned").length;

  return {
    loads,
    totalLoads,
    totalQuantity,
    effectiveLoadSize,
    effectiveSpacing,
    dispatchedCount,
    remainingCount,
  };
}
