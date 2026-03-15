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
  // A. Identity
  id: string;
  tenantId: string;
  externalId: string;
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
  id: string;
  tenantId: string;
  externalId: string;
  orderId: string;
  customerId: string;
  plantId: string;
  truckId: string;
  mixId: string;
  plantMixId: string | null;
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
  externalId: string;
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
  externalId: string;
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
  externalId: string;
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
  externalId: string;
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
  externalId: string;
  code: string;
  name: string;
  extraType: ExtraType;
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
  externalId: string;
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

export interface Order {
  id: string;
  tenantId: string;
  externalId: string;
  customerId: string;
  mixId: string;
  additiveIds: string[];
  siteAddress: string;
  quantityYd: number;
  requestedTime: Date;
  quoteId: string | null;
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
