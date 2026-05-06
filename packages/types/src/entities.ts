export type TruckStatus =
  | "at_plant"
  | "loading"
  | "en_route"
  | "at_site"
  | "returning"
  | "idle"
  | "down";

export type TruckType =
  | "rear_discharge"
  | "front_discharge"
  | "volumetric"
  | "mini_batch"
  | "pump"
  | "dump";

export type TransmissionType = "manual" | "automatic" | "amt";

export type FuelType = "diesel" | "natural_gas" | "electric" | "hybrid";

export type TruckAssignmentType = "dedicated" | "float" | "leased";

export type TruckOwnershipType = "owned" | "leased" | "rented" | "owner_operator";

export type TicketStatus =
  | "scheduled"
  | "assigned"
  | "batching"
  | "loaded"
  | "in_transit"
  | "at_site"
  | "pouring"
  | "washing"
  | "returning"
  | "at_plant"
  | "completed";

export type TicketOutcomeType =
  | "cancelled"
  | "returned"
  | "rejected";

export type TicketResponsibility =
  | "none"
  | "producer"
  | "customer"
  | "disputed";

/* ------------------------------------------------------------------ */
/*  Order types                                                        */
/* ------------------------------------------------------------------ */

export type OrderStatus =
  | "draft"
  | "scheduled"
  | "in_progress"
  | "completed"
  | "invoiced"
  | "cancelled";

export type OrderType = "standard" | "will_call";
export type OrderPriority = "normal" | "rush" | "hot_load";
export type QuantityUnit = "yd" | "tons";

/* ------------------------------------------------------------------ */
/*  Ticket billing & exception types                                   */
/* ------------------------------------------------------------------ */

export type BillingStatus =
  | "unbilled"
  | "ready_to_bill"
  | "billed"
  | "partially_billed"
  | "credit_issued"
  | "not_billable"
  | "write_off"
  | "review_required";

export type ReturnReason =
  | "over_ordered"
  | "site_not_ready"
  | "customer_cancelled"
  | "mix_rejected"
  | "drum_time_exceeded"
  | "weather"
  | "equipment_failure"
  | "access_blocked"
  | "other";

export type ReturnDisposition =
  | "reclaimed"
  | "ecology_blocks"
  | "washout_pit"
  | "reused"
  | "disposed"
  | "pending";

export type RejectReason =
  | "slump_out_of_spec"
  | "wrong_mix"
  | "temperature_out_of_spec"
  | "drum_time_exceeded"
  | "contamination"
  | "air_content_out_of_spec"
  | "customer_not_ready"
  | "duplicate_delivery"
  | "other";

export type CancelReason =
  | "customer_request"
  | "credit_hold"
  | "weather"
  | "plant_breakdown"
  | "truck_unavailable"
  | "dispatcher_decision"
  | "duplicate"
  | "other";

export type DecisionSource =
  | "manual"
  | "copilot_suggested"
  | "copilot_modified"
  | "copilot_auto"
  | "imported";

export interface Truck {
  // A. Identity
  id: string;
  tenantId: string;
  externalId: string | null;
  name: string;
  truckNumber: string;

  // B. Real-time operational (updated by dispatcher/worker, not config)
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  status: TruckStatus;
  currentTicketId: string | null;
  drumLoadedYd: number;
  drumTimeMin: number;
  driverId: string | null;
  driverHoursRemaining: number;
  lastGpsUpdate: Date;
  lastDispatchUpdate: Date;

  // C. Vehicle Identity & Registration (config)
  vin: string | null;
  licensePlate: string | null;
  licensePlateState: string | null;
  registrationExpiry: Date | null;

  // D. Chassis & Drum Specs (config)
  truckType: TruckType;
  chassisMake: string | null;
  chassisModel: string | null;
  chassisYear: number | null;
  drumCapacityYd: number;
  axleCount: number | null;
  gvwrLbs: number | null;
  tareLbs: number | null;
  transmissionType: TransmissionType | null;
  fuelType: FuelType | null;

  // E. Assignment (config)
  homePlantId: string;
  assignmentType: TruckAssignmentType;
  currentPlantId: string | null;
  ownershipType: TruckOwnershipType;

  // F. Telematics (config)
  gpsDeviceId: string | null;
  gpsProvider: string | null;
  eldDeviceId: string | null;

  // G. Maintenance & Compliance (config)
  dotInspectionExpiry: Date | null;
  insuranceExpiry: Date | null;
  insuranceCarrier: string | null;
  lastPreventiveMaintenanceDate: Date | null;
  nextPreventiveMaintenanceMiles: number | null;
  odometer: number | null;
  engineHours: number | null;

  // H. Financial (config)
  hourlyOperatingCost: number | null;

  // I. Lifecycle
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface Ticket {
  // A. Identity
  id: string;
  tenantId: string;
  externalId: string | null;
  ticketNumber: string;

  // B. Relationships
  orderId: string;
  customerId: string;
  projectId: string | null;
  plantId: string;
  truckId: string | null;
  driverId: string | null;
  mixId: string;
  plantMixId: string | null;

  // C. Load info — required on create (see ticketCreateSchema), nullable in DB for legacy rows
  loadNumber: number | null;
  totalLoads: number | null;
  quantityYd: number;
  quantityOrdered: number | null;
  quantityBatched: number | null;
  quantityDischarged: number | null;
  quantityReturned: number | null;
  fulfilledQuantityYd: number | null;
  cumulativeDelivered: number | null;
  quantityUnit: QuantityUnit;

  // D. Status
  status: TicketStatus;
  billingStatus: BillingStatus;

  // D2. V1 outcome fields
  outcomeType: TicketOutcomeType | null;
  responsibility: TicketResponsibility | null;
  outcomeAt: Date | null;
  outcomeReason: string | null;
  outcomeNotes: string | null;
  outcomeBy: string | null;

  // E. Lifecycle timestamps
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

  // F. Batch data (from batch plant)
  actualWeights: Record<string, number> | null;
  targetWeights: Record<string, number> | null;
  waterTotal: number | null;
  waterWithheld: number | null;
  maxWaterAllowedAtSite: number | null;
  waterAddedAtSite: number | null;

  // G. QC (on-ticket)
  slump: number | null;
  airContent: number | null;
  concreteTemperature: number | null;
  ambientTemperature: number | null;
  unitWeight: number | null;

  // H. ASTM C94 compliance
  timeLimitForDischarge: number | null;
  dischargeTimeExceeded: boolean;

  // I. Asphalt-specific
  grossWeightLbs: number | null;
  tareWeightLbs: number | null;
  netWeightLbs: number | null;
  hmaTemperatureF: number | null;
  acContentPct: number | null;

  // J. Return tracking
  returnReason: ReturnReason | null;
  returnNotes: string | null;
  returnDisposition: ReturnDisposition | null;

  // M. Void
  voidedAt: Date | null;
  voidedBy: string | null;
  voidReason: string | null;

  // N. Proof of delivery
  customerSignature: string | null;
  signedByName: string | null;
  signedAt: Date | null;

  // O. Wait & fees
  waitTimeMin: number | null;
  isShortLoad: boolean;
  isOvertime: boolean;
  shortLoadFee: number | null;
  waitTimeFee: number | null;
  overtimeSurcharge: number | null;

  // P. AI-native
  createdBy: DecisionSource;
  copilotReasoning: string | null;
  copilotConfidence: number | null;
  dispatcherOverride: boolean;
  overrideDetails: string | null;
  predictedEtaToSite: number | null;
  predictedDrumTime: number | null;
  predictedWaitAtSite: number | null;
  predictedRoundTrip: number | null;

  // Q. Notes
  notes: string | null;

  // R. Lifecycle
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  Ticket lines                                                       */
/* ------------------------------------------------------------------ */

export type TicketLineType = "primary" | "additive" | "extra";
export type TicketLineSource = "order_line" | "auto_applied" | "manual" | "adapter" | "batch_import";

export interface TicketLine {
  id: string;
  tenantId: string;
  ticketId: string;
  lineNo: number;
  lineType: TicketLineType;
  orderLineId: string | null;
  projectLineId: string | null;
  productId: string;
  productCodeSnapshot: string | null;
  productNameSnapshot: string | null;
  plannedQty: number | null;
  shippedQty: number | null;
  dischargedQty: number | null;
  returnedQty: number | null;
  billableQty: number | null;
  unit: string;
  unitPrice: number | null;
  amount: number | null;
  source: TicketLineSource;
  waived: boolean;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  Worker types & entity                                              */
/* ------------------------------------------------------------------ */

export type WorkerType = "driver" | "maintenance" | "support" | "yard";
export type WorkerStatus = "active" | "inactive" | "on_leave";
export type PayRateType = "hourly" | "per_load" | "salary";

export interface Worker {
  // A. Identity
  id: string;
  tenantId: string;
  externalId: string | null;
  firstName: string;
  lastName: string;
  initials: string;
  workerType: WorkerType;
  status: WorkerStatus;

  // B. Contact
  phone: string | null;
  email: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;

  // C. License & Compliance (drivers only)
  cdlNumber: string | null;
  cdlExpiry: Date | null;
  medicalCertExpiry: Date | null;

  // D. Assignment
  homePlantId: string;
  defaultStartTime: string;

  // E. HOS (drivers only)
  hoursDailyLimit: number | null;
  hoursWeeklyLimit: number | null;
  hoursUsedToday: number | null;
  hoursUsedThisWeek: number | null;

  // F. Pay & Payroll
  payRateType: PayRateType;
  payRate: number;
  payrollId: string | null;
  payrollSystem: string | null;

  // G. Employment
  hireDate: Date | null;
  certifications: string[];

  // H. Lifecycle
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export type AreaStatus = "active" | "inactive";

export interface Area {
  id: string;
  tenantId: string;
  name: string;
  externalId: string | null;
  status: AreaStatus;
  description: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface Plant {
  id: string;
  tenantId: string;
  externalId: string | null;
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

  // Configuration fields
  areaId: string;
  address: Address | null;
  phone: string | null;
  operatingHoursStart: string | null;
  operatingHoursEnd: string | null;
  batchLaneCount: number;
  maxDailyCapacityYd: number | null;
  timezone: string | null;
  plantManagerUserId: string | null;

  // Batch panel connectivity
  batchPanelIp: string | null;
  batchPanelPort: number | null;
  batchPanelProtocol: "tcp" | "modbus" | "api" | null;
  batchPanelVendor: string | null;
  batchPanelEnabled: boolean;

  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  Customer types & entity                                            */
/* ------------------------------------------------------------------ */

export type CustomerStatus = "active" | "inactive" | "hold" | "prospect";

export type CustomerType =
  | "general_contractor"
  | "subcontractor"
  | "homeowner"
  | "government"
  | "developer"
  | "commercial_other";

export type CreditStatus = "approved" | "cod_only" | "hold" | "pending";

export type PaymentTerms =
  | "cod"
  | "net_7"
  | "net_10"
  | "net_15"
  | "net_30"
  | "net_45"
  | "net_60";

export type PriorityTier = "strategic" | "key" | "standard" | "small";

export interface Customer {
  // A. Identity
  id: string;
  tenantId: string;
  externalId: string | null;
  code: string;
  name: string;
  dba: string | null;
  status: CustomerStatus;
  customerType: CustomerType;
  parentCustomerId: string | null;

  // B. Credit & Billing
  creditStatus: CreditStatus;
  creditLimit: number;
  creditUsed: number;
  paymentTerms: PaymentTerms;
  overdueAmount: number;
  taxExempt: boolean;
  taxExemptCertNo: string | null;
  taxExemptExpiry: Date | null;
  poRequired: boolean;

  // C. Contact & Address
  billingAddress: Address | null;
  mailingAddress: Address | null;
  phone: string | null;
  email: string | null;
  website: string | null;

  // D. Operational
  priorityTier: PriorityTier;
  defaultPlantId: string | null;
  salesRepId: string | null;

  // E. Metrics (synced from dispatch/accounting)
  ytdVolumeYd: number;
  lifetimeVolumeYd: number;
  avgMarginPct: number | null;
  avgSiteWaitMin: number | null;

  // F. Notes & Metadata
  notes: string | null;
  metadata: Record<string, unknown> | null;

  // G. Lifecycle
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  Project types & entity                                             */
/* ------------------------------------------------------------------ */

export type ProjectStatus = "active" | "completed" | "on_hold" | "cancelled";

export type PourType =
  | "flatwork"
  | "structural"
  | "foundation"
  | "walls"
  | "paving"
  | "grout"
  | "other";

export type PlacementMethod =
  | "direct"
  | "boom_pump"
  | "line_pump"
  | "conveyor"
  | "bucket"
  | "other";

export type Segment =
  | "residential"
  | "commercial"
  | "infrastructure"
  | "industrial"
  | "institutional";

export type MaxTruckSize = "standard" | "short" | "mini";

export interface Project {
  // A. Identity
  id: string;
  tenantId: string;
  externalId: string | null;
  customerId: string;
  code: string;
  name: string;
  status: ProjectStatus;

  // B. Location
  siteAddress: Address;
  lat: number | null;
  lng: number | null;
  county: string | null;
  accessNotes: string | null;
  maxTruckSize: MaxTruckSize | null;

  // C. Pour Info
  pourType: PourType | null;
  placementMethod: PlacementMethod | null;
  segment: Segment | null;
  defaultMixId: string | null;
  estimatedVolumeYd: number | null;
  deliveredVolumeYd: number;

  // D. Scheduling
  startDate: string | null;
  estimatedEndDate: string | null;
  preferredDeliveryWindow: string | null;
  loadSpacingMin: number | null;

  // E. Commercial
  poNumber: string | null;
  contractId: string | null;

  // F. Compliance
  isDotJob: boolean;
  isPrevailingWage: boolean;
  isDefaultSpotSales: boolean;

  // G. Operations
  defaultPlantId: string | null;
  travelTimeMin: number | null;
  siteContactName: string | null;
  siteContactPhone: string | null;
  salesRepId: string | null;

  // H. Notes & Metadata
  notes: string | null;
  metadata: Record<string, unknown> | null;

  // I. Lifecycle
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  Project Lines (committed bid items per project)                    */
/* ------------------------------------------------------------------ */

export type ProjectLineType = "mix" | "extra" | "additive";
export type ProjectLineStatus = "active" | "fulfilled" | "cancelled";
/** Where the unit price came from when the line was created. "override" = sales typed it. */
export type PriceSourceScope = "base" | "area" | "plant" | "customer" | "override";

export interface ProjectLine {
  id: string;
  tenantId: string;
  projectId: string;
  lineNo: number;
  lineType: ProjectLineType;
  productId: string;
  committedQty: number | null;
  committedUnit: string;
  committedUnitPrice: number;
  deliveredQty: number;
  status: ProjectLineStatus;
  sourcePriceScope: PriceSourceScope | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
}

/* ------------------------------------------------------------------ */
/*  Order Lines (per-order dispatch commitments)                       */
/* ------------------------------------------------------------------ */

export type OrderLineType = "primary" | "extra" | "additive";
export type OrderLineStatus = "active" | "fulfilled" | "cancelled";

export interface OrderLine {
  id: string;
  tenantId: string;
  orderId: string;
  lineNo: number;
  lineType: OrderLineType;
  productId: string;
  projectLineId: string;
  orderQty: number | null;
  unit: string;
  unitPrice: number;
  deliveredQty: number;
  status: OrderLineStatus;
  parentOrderLineId: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
}

/* ------------------------------------------------------------------ */
/*  Material types & entities                                          */
/* ------------------------------------------------------------------ */

export type MaterialType =
  | "cement"
  | "coarse_aggregate"
  | "fine_aggregate"
  | "water"
  | "admixture"
  | "scm"
  | "fiber"
  | "pigment";

export type MaterialStatus = "active" | "inactive";

/** Type-specific properties for aggregate materials. */
export interface AggregateProperties {
  astmSizeNumber?: string;
  finenesModulus?: number;
}

/** Type-specific properties for chemical admixtures. */
export interface AdmixtureProperties {
  astmType?: string;
  dosageMin?: number;
  dosageMax?: number;
  density?: number;
  shelfLifeDays?: number;
  freezePointF?: number;
}

/** Type-specific properties for cement and SCMs. */
export interface CementitiousProperties {
  specificGravity?: number;
  astmSpec?: string;
}

export type MaterialProperties = AggregateProperties | AdmixtureProperties | CementitiousProperties | Record<string, unknown>;

export interface Material {
  id: string;
  tenantId: string;
  externalId: string | null;
  code: string;
  name: string;
  materialType: MaterialType;
  subType: string | null;
  batchUom: string;
  inventoryUom: string;
  dosageUom: string;
  purchaseUom: string;
  batchToInventoryFactor: number | null;
  properties: MaterialProperties | null;
  status: MaterialStatus;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface PlantMaterial {
  id: string;
  tenantId: string;
  plantId: string;
  materialId: string;
  supplier: string | null;
  source: string | null;
  costPerUnit: number;
  storageLocation: string | null;
  capacity: number | null;
  currentLevel: number | null;
  reorderPoint: number | null;
  specificGravity: number | null;
  absorptionPct: number | null;
  currentMoisturePct: number | null;
  createdAt: Date;
  updatedAt: Date;
}

/* ------------------------------------------------------------------ */
/*  Mix types & entities                                               */
/* ------------------------------------------------------------------ */

export type MixStatus = "active" | "inactive" | "discontinued";
export type SpecType = "performance" | "dot" | "proprietary";

export interface ConcreteMixSpecs {
  psiRating: number;
  slumpIn: number;
  maxAggSizeIn: number;
  airEntrained: boolean;
  cementType: string | null;
  maxDrumTimeMin: number;
}

export interface AsphaltMixSpecs {
  binderGrade: string;
  binderContentPct: number;
  targetAirVoidPct: number;
  vmaPct: number;
  aggGradation: string;
  minPlacementTempF: number;
}

export type MixSpecs = ConcreteMixSpecs | AsphaltMixSpecs;

export interface Mix {
  id: string;
  tenantId: string;
  externalId: string | null;
  code: string;
  name: string;
  businessLine: BusinessLine;
  status: MixStatus;
  specs: MixSpecs;
  specType: SpecType;
  dotSpec: string | null;
  category: string | null;
  tags: string[];
  specialInstructions: string | null;
  listPricePerUnit: number | null;
  unitOfMeasure: "yd" | "ton";
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface PlantMix {
  id: string;
  tenantId: string;
  plantId: string;
  mixId: string;
  plantMixCode: string;
  materialCostPerUnit: number | null;
  plantPricePerUnit: number | null;
  available: boolean;
  seasonal: boolean;
  seasonStart: string | null;
  seasonEnd: string | null;
  dotApproved: boolean;
  dotJmfNumber: string | null;
  dotApprovalExpiry: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlantMixMaterial {
  id: string;
  plantMixId: string;
  plantMaterialId: string;
  quantityPerUnit: number;
  quantityUom: string;
  sortOrder: number;
  notes: string | null;
}

/* ------------------------------------------------------------------ */
/*  Extra types & entity (surcharges, fees, services)                  */
/* ------------------------------------------------------------------ */

export type ExtraType = "surcharge" | "fee" | "service";
export type ExtraScope = "order" | "load";

export type ExtraCalcMethod =
  | "flat"
  | "per_yd"
  | "per_yd_under"
  | "per_minute"
  | "per_mile"
  | "multiplier"
  | "percentage";

export type ExtraTrigger =
  | "manual"
  | "auto_quantity"
  | "auto_schedule"
  | "auto_duration"
  | "auto_distance";

export interface Extra {
  id: string;
  tenantId: string;
  externalId: string | null;
  code: string;
  name: string;
  extraType: ExtraType;
  scope: ExtraScope;
  status: "active" | "inactive";
  calcMethod: ExtraCalcMethod;
  calcRate: number;
  calcThreshold: number | null;
  trigger: ExtraTrigger;
  appliesOnDays: number[] | null;
  appliesAfterHour: number | null;
  appliesBeforeHour: number | null;
  waivable: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  Additive types & entity (customer-facing mix modifiers)            */
/* ------------------------------------------------------------------ */

export interface Additive {
  id: string;
  tenantId: string;
  externalId: string | null;
  code: string;
  name: string;
  status: "active" | "inactive";
  defaultMaterialId: string | null;
  defaultDosage: string | null;
  unitOfMeasure: string;
  pricePerUnit: number;
  compatibleMixIds: string[] | null;
  affectsDrumTime: boolean;
  drumTimeAdjustMin: number | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  Price types & entity (unified multi-scope pricing)                 */
/* ------------------------------------------------------------------ */

export type PriceProductType = "mix" | "additive" | "extra";
export type PriceScope = "base" | "area" | "plant" | "customer" | "project";
export type PriceStatus = "draft" | "active";

export interface Price {
  id: string;
  tenantId: string;
  productType: PriceProductType;
  productId: string;
  scope: PriceScope;
  scopeId: string | null;
  pricePerUnit: number | null;
  calcRate: number | null;
  calcMethod: string | null;
  calcThreshold: number | null;
  waived: boolean;
  minQuantity: number | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  status: PriceStatus;
  notes: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface ResolvedPrice {
  price: Price;
  /** Whether the result came from the unified prices table or legacy fallback columns */
  resolutionSource: "unified" | "legacy";
  /** Which scope level actually matched */
  matchedScope: PriceScope;
  /** The full chain that was searched (for debugging/audit) */
  searchedScopes: PriceScope[];
  /** The normalized scope chain that was evaluated */
  searchedChain: Array<{ scope: PriceScope; scopeId: string | null }>;
}

export interface Order {
  // A. Identity
  id: string;
  tenantId: string;
  externalId: string | null;
  orderNumber: string;
  businessLine: "ready_mix" | "asphalt";
  orderType: OrderType;
  status: OrderStatus;

  // B. Customer, Project & Plant
  customerId: string;
  projectId: string;
  plantId: string;

  // C. Quantity
  quantityOrdered: number;
  quantityDelivered: number;
  quantityUnit: QuantityUnit;
  loadSize: number | null;
  loadSpacingMin: number | null;

  // D. Pour (overrides Project defaults)
  pourType: PourType | null;
  placementMethod: PlacementMethod | null;

  // E. Scheduling
  deliveryDate: string;
  requestedTime: Date;
  priority: OrderPriority;

  // F. Site Contact (overrides Project defaults)
  siteContactName: string | null;
  siteContactPhone: string | null;

  // G. Commercial
  poNumber: string | null;
  quoteId: string | null;
  specialInstructions: string | null;

  // H. Lifecycle
  cancelledAt: Date | null;
  cancelReason: string | null;
  holdReason: string | null;
  releasedAt: Date | null;
  heldAt: Date | null;

  // I. People
  salesRepId: string | null;
  createdByUserId: string | null;

  // J. AI-native
  createdBy: DecisionSource;
  copilotReasoning: string | null;
  copilotConfidence: number | null;

  // K. Notes & Metadata
  notes: string | null;
  metadata: Record<string, unknown> | null;

  // L. Lifecycle timestamps
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  Ticket join tables                                                 */
/* ------------------------------------------------------------------ */

export interface TicketExtra {
  id: string;
  ticketId: string;
  extraId: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  waived: boolean;
  waivedBy: string | null;
  notes: string | null;
}

export interface TicketAdditive {
  id: string;
  ticketId: string;
  additiveId: string;
  dosage: number;
  dosageUom: string;
  notes: string | null;
}

/* ------------------------------------------------------------------ */
/*  Tenant supporting types                                            */
/* ------------------------------------------------------------------ */

export interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface TenantCertification {
  type: "nrmca_plant" | "nrmca_quality" | "nrmca_sustainability" | "iso_9001" | "leed";
  id: string;
  expiresAt: Date | null;
}

export interface StateLicense {
  state: string;
  licenseNumber: string;
  licenseType: string;
  expiresAt: Date | null;
}

export interface DotPrequalification {
  stateDot: string;
  workClasses: string[];
  maxCapacityRating: number | null;
  expiresAt: Date | null;
}

export interface FeatureFlags {
  qcModule: boolean;
  gpsTracking: boolean;
  creditCheck: boolean;
  driverHos: boolean;
  asphaltModule: boolean;
  pumpScheduling: boolean;
  customerPortal: boolean;
  advancedAnalytics: boolean;
}

export interface OperationalDefaults {
  defaultDrumTimeLimitMin: number;
  shortLoadThresholdYd: number;
  overtimeStartHour: number;
  saturdayRateMultiplier: number;
  defaultPourWindowMin: number;
  minLoadSizeYd: number;
  maxLoadsPerTruck: number;
  washoutTimeSec: number;
}

export type TenantStatus =
  | "pending_setup"
  | "trialing"
  | "active"
  | "past_due"
  | "suspended"
  | "churned"
  | "archived";

export type CompanyType = "producer" | "contractor" | "supplier" | "broker";

export type BusinessLine =
  | "ready_mix"
  | "asphalt"
  | "aggregates"
  | "precast"
  | "block"
  | "sand_gravel";

export type UnitSystem = "imperial" | "metric";

export type DispatchMode = "manual" | "copilot_suggest" | "copilot_auto";

export type BillingProvider = "stripe" | "manual" | "enterprise";

export type PlanTier = "trial" | "starter" | "professional" | "enterprise";

/* ------------------------------------------------------------------ */
/*  Tenant entity                                                      */
/* ------------------------------------------------------------------ */

export interface Tenant {
  // A. Identity
  id: string;
  slug: string;
  name: string;
  legalName: string | null;
  externalId: string | null;
  logoUrl: string | null;
  brandColor: string | null;

  // B. Business Profile — General
  companyType: CompanyType;
  businessLines: BusinessLine[];
  primaryEmail: string;
  billingEmail: string | null;
  phone: string | null;
  website: string | null;
  address: Address | null;

  // C. Business Profile — Industry
  dotNumber: string | null;
  mcNumber: string | null;
  taxId: string | null;
  naicsCode: string | null;
  nrmcaMemberId: string | null;
  certifications: TenantCertification[] | null;
  stateContractorLicenses: StateLicense[] | null;
  dotPrequalifications: DotPrequalification[] | null;

  // D. Operational Scale
  plantCount: number;
  fleetSize: number;
  driverCount: number;
  serviceRadiusMiles: number | null;
  operatesOwnFleet: boolean;
  hasCentralDispatch: boolean;

  // E. Subscription & Billing
  stripeCustomerId: string | null;
  billingProvider: BillingProvider;
  planTier: PlanTier;
  planSeats: number;
  planPlantLimit: number;
  planTruckLimit: number;
  billingCurrency: string;
  taxExempt: boolean;

  // F. Configuration & Preferences
  timezone: string;
  locale: string;
  unitSystem: UnitSystem;
  currency: string;
  fiscalYearStartMonth: number;
  dispatchMode: DispatchMode;
  copilotConfidenceThreshold: number;
  features: FeatureFlags;
  operationalDefaults: OperationalDefaults;

  // G. Security & Compliance
  ssoEnabled: boolean;
  ssoProvider: string | null;
  ssoConnectionId: string | null;
  ssoDomain: string | null;
  mfaRequired: boolean;
  dataRetentionDays: number;
  dataResidencyRegion: string | null;

  // H. Lifecycle
  status: TenantStatus;
  onboardingStep: string | null;
  onboardingCompletedAt: Date | null;
  trialStart: Date | null;
  trialEnd: Date | null;
  activatedAt: Date | null;
  suspendedAt: Date | null;
  suspensionReason: string | null;
  churnedAt: Date | null;
  churnReason: string | null;

  // I. Metadata
  parentTenantId: string | null;
  tags: string[];
  publicMetadata: Record<string, unknown>;
  privateMetadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  User supporting types                                              */
/* ------------------------------------------------------------------ */

export type UserStatus = "active" | "suspended" | "deactivated";
export type PlatformRole = "member" | "platform_admin" | "platform_support";

export type MembershipStatus = "pending" | "active" | "suspended" | "revoked";

export type TenantRole =
  | "owner"
  | "admin"
  | "dispatcher"
  | "plant_manager"
  | "driver"
  | "viewer";

/* ------------------------------------------------------------------ */
/*  User entity                                                        */
/* ------------------------------------------------------------------ */

export interface User {
  id: string;
  workosUserId: string | null;
  email: string;
  name: string;
  avatarUrl: string | null;
  status: UserStatus;
  platformRole: PlatformRole;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/* ------------------------------------------------------------------ */
/*  TenantMembership entity                                            */
/* ------------------------------------------------------------------ */

export interface TenantMembership {
  id: string;
  tenantId: string;
  userId: string;
  role: TenantRole;
  invitedBy: string | null;
  invitedAt: Date;
  acceptedAt: Date | null;
  status: MembershipStatus;
  createdAt: Date;
  updatedAt: Date;
}

/* ------------------------------------------------------------------ */
/*  Schedule types & entities                                           */
/* ------------------------------------------------------------------ */

export type ScheduleAssignmentStatus = "scheduled" | "confirmed" | "completed" | "no_show" | "cancelled";
export type ScheduleSource = "template" | "manual" | "copilot";
export type OffReason = "pto" | "sick" | "personal" | "rest_day" | "bereavement" | "jury_duty" | "union_leave" | "suspension" | "unscheduled";
export type StaffingDemandSource = "manual" | "forecast" | "copilot" | "template";
export type StaffingWorkerType = "driver" | "maintenance" | "support" | "yard";

export interface ScheduleAssignment {
  id: string;
  tenantId: string;
  workerId: string;
  date: string;
  isOff: boolean;
  offReason: OffReason | null;
  startTime: string | null;
  endTime: string | null;
  deadheadPlantId: string | null;
  assignedPlantId: string | null;
  reportPlantId: string | null;
  truckId: string | null;
  status: ScheduleAssignmentStatus;
  source: ScheduleSource;
  shiftTemplateId: string | null;
  notes: string | null;
  createdByUserId: string | null;
  confirmedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface PlantStaffingDemand {
  id: string;
  tenantId: string;
  plantId: string;
  date: string;
  workerType: StaffingWorkerType;
  workersNeeded: number;
  source: StaffingDemandSource;
  demandTemplateId: string | null;
  notes: string | null;
  createdByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ShiftTemplate {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  workerType: StaffingWorkerType;
  plantId: string | null;
  workerIds: string[];
  effectiveStart: string;
  effectiveEnd: string | null;
  isActive: boolean;
  createdByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface ShiftTemplateDay {
  id: string;
  shiftTemplateId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string | null;
  deadheadPlantId: string | null;
  assignedPlantId: string | null;
}

export type RosterTemplate = ShiftTemplate;
export type RosterTemplateDay = ShiftTemplateDay;

export interface DemandTemplate {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  workerType: StaffingWorkerType;
  effectiveStart: string;
  effectiveEnd: string | null;
  isActive: boolean;
  createdByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface DemandTemplateDay {
  id: string;
  demandTemplateId: string;
  dayOfWeek: number;
  plantId: string;
  workersNeeded: number;
}
