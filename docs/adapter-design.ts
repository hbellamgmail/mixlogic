// ============================================================
// packages/types/src/entities.ts
// Unified data model — your Rosetta Stone
// ============================================================

export interface Truck {
  id: string;
  tenantId: string;
  externalId: string; // ID in the source dispatch system
  name: string; // e.g. "T-17"
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  status: TruckStatus;
  currentTicketId: string | null;
  drumLoadedYd: number;
  drumTimeMin: number; // minutes since batch
  driverId: string;
  driverHoursRemaining: number;
  homePlantId: string;
  lastGpsUpdate: Date;
  lastDispatchUpdate: Date;
}

export type TruckStatus =
  | 'at_plant'      // waiting at plant yard
  | 'loading'       // being batched
  | 'en_route'      // heading to job site
  | 'at_site'       // arrived, waiting or pouring
  | 'returning'     // heading back to plant
  | 'idle'          // no assignment
  | 'down';         // mechanical issue

export interface Ticket {
  id: string;
  tenantId: string;
  externalId: string;
  orderId: string;
  customerId: string;
  plantId: string;
  truckId: string | null;
  driverId: string | null;
  mixId: string;
  quantityYd: number;
  status: TicketStatus;
  billingStatus: BillingStatus;
  outcomeType: TicketOutcomeType | null;
  responsibility: TicketResponsibility | null;
  outcomeAt: Date | null;
  outcomeReason: string | null;
  outcomeNotes: string | null;
  outcomeBy: string | null;

  // Timestamps (null = hasn't happened yet)
  scheduledTime: Date;
  assignedTime: Date | null;
  batchStartTime: Date | null;
  batchEndTime: Date | null;
  waterAddedTime: Date | null;
  departPlantTime: Date | null;
  arriveAtSiteTime: Date | null;
  startPourTime: Date | null;
  endPourTime: Date | null;
  departSiteTime: Date | null;
  returnPlantTime: Date | null;

  // Batch data (from batch plant system)
  actualWeights: Record<string, number> | null; // material → actual weight
  waterAdded: number | null;
  slump: number | null;

  // AI-native fields
  createdBy: DecisionSource;
  copilotReasoning: string | null;      // why copilot suggested this assignment
  copilotConfidence: number | null;     // 0-1
  dispatcherOverride: boolean;          // did dispatcher change copilot's suggestion?
  overrideDetails: string | null;       // what they changed

  // Predictions (filled by copilot at creation, compared against actuals later)
  predictedEtaToSite: number | null;    // minutes
  predictedDrumTime: number | null;     // minutes
  predictedWaitAtSite: number | null;   // minutes
  predictedRoundTrip: number | null;    // minutes
}

export type TicketStatus =
  | 'scheduled'
  | 'assigned'
  | 'batching'
  | 'loaded'
  | 'in_transit'
  | 'at_site'
  | 'pouring'
  | 'washing'
  | 'returning'
  | 'at_plant'
  | 'completed';

// V1 target: keep exception type separate from commercial responsibility.
export type TicketOutcomeType =
  | 'cancelled'
  | 'returned'
  | 'rejected';

export type TicketResponsibility =
  | 'none'
  | 'producer'
  | 'customer'
  | 'disputed';

export type BillingStatus =
  | 'unbilled'
  | 'ready_to_bill'
  | 'billed'
  | 'partially_billed'
  | 'credit_issued'
  | 'not_billable'
  | 'write_off'
  | 'review_required';

export type DecisionSource =
  | 'manual'                  // dispatcher created from scratch
  | 'copilot_suggested'       // copilot pre-filled, dispatcher confirmed
  | 'copilot_modified'        // copilot pre-filled, dispatcher changed something
  | 'copilot_auto'            // copilot created automatically (Phase 3)
  | 'imported';               // from quote or external system

export interface Plant {
  id: string;
  tenantId: string;
  externalId: string;
  name: string;
  lat: number;
  lng: number;
  status: 'online' | 'offline' | 'maintenance';
  cementSiloPct: number;
  aggBinLevels: Record<string, number>; // bin name → percentage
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
  avgSiteWaitMin: number | null;  // computed from historical GPS data
  priorityTier: 'high' | 'standard' | 'low';
  lastUpdate: Date;
}

export interface Mix {
  id: string;
  tenantId: string;
  externalId: string;
  description: string;       // e.g. "4000 PSI w/ fiber"
  psiRating: number;
  recipe: Record<string, number>; // material → target weight per yard
  materialCostPerYd: number;
  addMixtures: string[];
  maxDrumTimeMin: number;
  specialInstructions: string | null;
}

// ============================================================
// packages/types/src/events.ts
// Internal event types — what flows through SQS
// ============================================================

export interface BaseEvent {
  id: string;
  tenantId: string;
  timestamp: Date;
  source: string;        // which adapter produced this
  sourceSystem: string;  // e.g. "concretego", "samsara", "cloudbatch"
}

export interface TruckPositionEvent extends BaseEvent {
  type: 'truck.position';
  truckExternalId: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  drumRpm: number | null;
}

export interface TicketStatusEvent extends BaseEvent {
  type: 'ticket.status_changed';
  ticketExternalId: string;
  oldStatus: TicketStatus | null;
  newStatus: TicketStatus;
  metadata: Record<string, unknown>; // raw data from source system
}

export interface BatchCompleteEvent extends BaseEvent {
  type: 'batch.complete';
  ticketExternalId: string;
  plantExternalId: string;
  actualWeights: Record<string, number>;
  waterAdded: number;
  batchDurationSec: number;
}

export interface PlantStatusEvent extends BaseEvent {
  type: 'plant.status';
  plantExternalId: string;
  cementSiloPct: number;
  aggBinLevels: Record<string, number>;
  batchQueueCount: number;
}

export type SystemEvent =
  | TruckPositionEvent
  | TicketStatusEvent
  | BatchCompleteEvent
  | PlantStatusEvent;

// ============================================================
// packages/types/src/copilot.ts
// Copilot suggestion types
// ============================================================

export interface CopilotSuggestion {
  id: string;
  tenantId: string;
  timestamp: Date;
  type: SuggestionType;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  description: string;
  reasoning: string;        // human-readable explanation of WHY
  confidence: number;       // 0-1
  suggestedAction: unknown; // type-specific action payload
  relatedEntities: {
    truckIds?: string[];
    ticketIds?: string[];
    orderIds?: string[];
    plantIds?: string[];
    customerIds?: string[];
  };
  // Tracked after dispatcher sees it
  dispatcherResponse: 'pending' | 'accepted' | 'modified' | 'ignored' | null;
  dispatcherModification: string | null;
  respondedAt: Date | null;
}

export type SuggestionType =
  | 'truck_idle_alert'
  | 'drum_time_warning'
  | 'plant_material_low'
  | 'eta_slipping'
  | 'schedule_optimization'
  | 'ticket_reassignment'
  | 'mix_mismatch'
  | 'quote_not_dispatched'
  | 'customer_credit_warning';

// ============================================================
// packages/adapters/src/base.ts
// Base adapter interface — every vendor adapter implements this
// ============================================================

export interface AdapterConfig {
  tenantId: string;
  systemType: 'dispatch' | 'batch' | 'gps' | 'crm' | 'qc' | 'accounting';
  vendor: string;          // e.g. "sysdyne", "command_alkon", "samsara"
  credentials: Record<string, string>; // encrypted, per-tenant
  pollIntervalMs?: number; // for polling-based adapters
  webhookSecret?: string;  // for webhook-based adapters
}

export abstract class BaseAdapter {
  constructor(protected config: AdapterConfig) {}

  // Initialize connection, validate credentials
  abstract connect(): Promise<void>;

  // Health check
  abstract healthCheck(): Promise<boolean>;

  // Start producing events (polling or webhook registration)
  abstract startIngestion(emit: (event: SystemEvent) => Promise<void>): Promise<void>;

  // Stop gracefully
  abstract stopIngestion(): Promise<void>;

  // Optional: write back to the source system
  // (e.g. create order in dispatch, trigger batch in plant)
  async writeBack?(action: WriteBackAction): Promise<WriteBackResult>;
}

export interface WriteBackAction {
  type: 'create_order' | 'update_ticket_status' | 'trigger_batch';
  payload: Record<string, unknown>;
}

export interface WriteBackResult {
  success: boolean;
  externalId?: string;
  error?: string;
}

// ============================================================
// Example: Samsara GPS adapter (simplified)
// ============================================================

// class SamsaraGpsAdapter extends BaseAdapter {
//   private intervalHandle: NodeJS.Timer | null = null;
//
//   async connect() {
//     // Validate API key against Samsara's /fleet/vehicles endpoint
//   }
//
//   async healthCheck() {
//     // Quick ping to Samsara API
//   }
//
//   async startIngestion(emit) {
//     // Option A: Poll every 30s
//     this.intervalHandle = setInterval(async () => {
//       const vehicles = await samsaraApi.getVehicleLocations();
//       for (const v of vehicles) {
//         await emit({
//           type: 'truck.position',
//           tenantId: this.config.tenantId,
//           truckExternalId: v.id,
//           lat: v.latitude,
//           lng: v.longitude,
//           speed: v.speed,
//           heading: v.heading,
//           drumRpm: null, // Samsara doesn't have this; other adapters might
//           // ...
//         });
//       }
//     }, this.config.pollIntervalMs ?? 30_000);
//
//     // Option B: Register webhook for real-time updates
//     // await samsaraApi.registerWebhook(this.webhookUrl);
//   }
//
//   async stopIngestion() {
//     if (this.intervalHandle) clearInterval(this.intervalHandle);
//   }
// }
