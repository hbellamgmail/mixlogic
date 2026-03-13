export type TruckStatus =
  | "at_plant"
  | "loading"
  | "en_route"
  | "at_site"
  | "returning"
  | "idle"
  | "down";

export type TicketStatus =
  | "scheduled"
  | "batching"
  | "loaded"
  | "in_transit"
  | "at_site"
  | "pouring"
  | "returning"
  | "completed"
  | "cancelled";

export type DecisionSource =
  | "manual"
  | "copilot_suggested"
  | "copilot_modified"
  | "copilot_auto"
  | "imported";

export interface Truck {
  id: string;
  tenantId: string;
  externalId: string;
  name: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  status: TruckStatus;
  currentTicketId: string | null;
  drumLoadedYd: number;
  drumTimeMin: number;
  driverId: string;
  driverHoursRemaining: number;
  homePlantId: string;
  lastGpsUpdate: Date;
  lastDispatchUpdate: Date;
}

export interface Ticket {
  id: string;
  tenantId: string;
  externalId: string;
  orderId: string;
  customerId: string;
  plantId: string;
  truckId: string;
  mixId: string;
  quantityYd: number;
  status: TicketStatus;
  scheduledTime: Date;
  batchStartTime: Date | null;
  batchEndTime: Date | null;
  departPlantTime: Date | null;
  arriveAtSiteTime: Date | null;
  startPourTime: Date | null;
  endPourTime: Date | null;
  departSiteTime: Date | null;
  returnPlantTime: Date | null;
  actualWeights: Record<string, number> | null;
  waterAdded: number | null;
  slump: number | null;
  createdBy: DecisionSource;
  copilotReasoning: string | null;
  copilotConfidence: number | null;
  dispatcherOverride: boolean;
  overrideDetails: string | null;
  predictedEtaToSite: number | null;
  predictedDrumTime: number | null;
  predictedWaitAtSite: number | null;
  predictedRoundTrip: number | null;
}

export interface Plant {
  id: string;
  tenantId: string;
  externalId: string;
  name: string;
  lat: number;
  lng: number;
  status: "online" | "offline" | "maintenance";
  cementSiloPct: number;
  aggBinLevels: Record<string, number>;
  batchQueueCount: number;
  currentBatchTicketId: string | null;
  avgBatchCycleMin: number;
  trucksOnYard: number;
  lastUpdate: Date;
}

export interface Customer {
  id: string;
  tenantId: string;
  externalId: string;
  name: string;
  creditLimit: number;
  creditUsed: number;
  paymentTerms: string;
  overdueAmount: number;
  ytdVolumeYd: number;
  avgMarginPct: number | null;
  avgSiteWaitMin: number | null;
  priorityTier: "high" | "standard" | "low";
  lastUpdate: Date;
}

export interface Mix {
  id: string;
  tenantId: string;
  externalId: string;
  description: string;
  psiRating: number;
  recipe: Record<string, number>;
  materialCostPerYd: number;
  addMixtures: string[];
  maxDrumTimeMin: number;
  specialInstructions: string | null;
}

export interface Order {
  id: string;
  tenantId: string;
  externalId: string;
  customerId: string;
  mixId: string;
  siteAddress: string;
  quantityYd: number;
  requestedTime: Date;
  quoteId: string | null;
}
