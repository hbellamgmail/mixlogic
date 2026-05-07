import type { CopilotSuggestion } from "./copilot";
import type {
  Additive, Address, AreaStatus, BusinessLine, CreditStatus, CustomerStatus, CustomerType,
  Extra, ExtraCalcMethod, ExtraTrigger, ExtraType,
  FeatureFlags, FuelType, Material, MaterialStatus, MaterialType, MaxTruckSize, Mix, MixSpecs, MixStatus, PlantMix, ProjectStatus,
  OperationalDefaults, OrderPriority, PaymentTerms, PlacementMethod, Plant, PourType, Price, PriceProductType, PriceScope, PriceStatus,
  PriorityTier, Segment, SpecType, Tenant, TenantMembership, Ticket, Truck,
  TransmissionType, TruckAssignmentType, TruckOwnershipType, TruckStatus, TruckType,
} from "./entities";

export type UiTone = "neutral" | "info" | "success" | "warning" | "danger";

export type CopilotDecision = "approve" | "dismiss" | "edit";

export interface TruckViewModel {
  id: string;
  name: string;
  driverName: string;
  status: TruckStatus;
  tone: UiTone;
  locationLabel: string;
  etaLabel: string | null;
  assignedProjectCode: string;
  drumTimeMin: number;
  speed: number;
}

export interface PlantViewModel {
  id: string;
  name: string;
  status: Plant["status"];
  tone: UiTone;
  throughputLabel: string;
  queueLabel: string;
  note: string;
}

export type LoadStatus = "scheduled" | "loading" | "en-route" | "watch";

export interface LoadViewModel {
  id: string;
  code: string;
  scheduledAt: string;
  promisedAt: string;
  truckName: string;
  status: LoadStatus;
  quantityYd: number;
}

export interface ProjectViewModel {
  id: string;
  code: string;
  customerName: string;
  siteAddress: string;
  mixDescription: string;
  windowLabel: string;
  priority: UiTone;
  stageLabel: string;
  plantName: string;
  dispatcherNote: string;
  aiSummary: string;
  loads: LoadViewModel[];
}

export interface SuggestionViewModel {
  id: string;
  title: string;
  category: string;
  priorityTone: UiTone;
  projectCode: string;
  reasoning: string;
  impact: string;
  recommendedAction: string;
  confidence: number;
  confidenceLabel: string;
  relatedEntities: CopilotSuggestion["relatedEntities"];
  dispatcherResponse: CopilotSuggestion["dispatcherResponse"];
}

export interface MetricCardViewModel {
  label: string;
  value: string;
  helper: string;
  tone: UiTone;
}

export interface ActivityItemViewModel {
  id: string;
  title: string;
  detail: string;
  time: string;
}

export interface TenantMemberRoleSummary {
  id: string;
  slug: string;
  name: string;
  isSystem: boolean;
}

export type TenantMemberPlantScopeMode = "all" | "selected";

export interface TenantMemberSummary {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  status: TenantMembership["status"];
  invitedAt: Date;
  acceptedAt: Date | null;
  roles: TenantMemberRoleSummary[];
  plantScopeMode: TenantMemberPlantScopeMode;
  plantIds: string[];
  plantNames: string[];
}

export interface TenantMemberDetail extends TenantMemberSummary {
  role: TenantMembership["role"];
  invitedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type InviteMemberResult =
  | { outcome: "invited"; member: TenantMemberDetail }
  | { outcome: "existing_member"; member: TenantMemberDetail };

export interface TenantMemberViewModel extends TenantMemberSummary {
  statusLabel: string;
  statusTone: UiTone;
  invitedAtLabel: string;
  acceptedAtLabel: string | null;
  rolesLabel: string;
  plantScopeLabel: string;
}

export interface TenantMemberDetailViewModel extends TenantMemberDetail {
  statusLabel: string;
  statusTone: UiTone;
  invitedAtLabel: string;
  acceptedAtLabel: string | null;
  rolesLabel: string;
  plantScopeLabel: string;
}

export type PlatformTenantStatus = Tenant["status"];

export type PlatformTenantOnboardingState =
  | "not_started"
  | "in_progress"
  | "completed"
  | "owner_invite_pending";

export interface PlatformOwnerAccessView {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  status: TenantMembership["status"];
  role: TenantMembership["role"];
  invitedAt: Date;
  acceptedAt: Date | null;
}

export interface PlatformTenantSummary {
  tenantId: string;
  slug: string;
  name: string;
  status: PlatformTenantStatus;
  onboardingStep: string | null;
  onboardingState: PlatformTenantOnboardingState;
  onboardingCompletedAt: Date | null;
  timezone: string;
  planTier: Tenant["planTier"];
  createdAt: Date;
  updatedAt: Date;
  memberCount: number;
  owner: PlatformOwnerAccessView | null;
  ownerInvitePending: boolean;
  needsOwnerAction: boolean;
  attentionReason: string | null;
}

export interface PlatformTenantDetail {
  tenant: Tenant;
  owner: PlatformOwnerAccessView | null;
  memberCount: number;
  ownerInvitePending: boolean;
  needsOwnerAction: boolean;
  attentionReason: string | null;
  onboardingState: PlatformTenantOnboardingState;
  members: TenantMemberSummary[];
}

export interface PlatformTenantSummaryViewModel extends PlatformTenantSummary {
  statusLabel: string;
  statusTone: UiTone;
  onboardingLabel: string;
  onboardingTone: UiTone;
  createdAtLabel: string;
  updatedAtLabel: string;
  ownerLabel: string;
  ownerStatusLabel: string;
  ownerStatusTone: UiTone;
}

export interface PlatformTenantDetailViewModel extends PlatformTenantDetail {
  statusLabel: string;
  statusTone: UiTone;
  onboardingLabel: string;
  onboardingTone: UiTone;
  createdAtLabel: string;
  updatedAtLabel: string;
  ownerStatusLabel: string;
  ownerStatusTone: UiTone;
}

export interface QuickLinkViewModel {
  id: string;
  label: string;
  description: string;
  href: string;
}

export type AttentionSource = "project" | "plant" | "copilot";

export interface AttentionItemViewModel {
  id: string;
  tone: UiTone;
  title: string;
  detail: string;
  source: AttentionSource;
  href: string;
  urgencyLabel?: string;
}

export interface ShiftContextViewModel {
  greeting: string;
  timeRemainingLabel: string;
  loadsRemainingLabel: string;
  dateLabel: string;
  tenantName: string;
}

export type FleetPulseStatus = "en_route" | "loading" | "at_plant" | "idle" | "down";

export interface FleetPulseSegment {
  status: FleetPulseStatus;
  label: string;
  count: number;
  tone: UiTone;
}

export interface EnrichedMetricViewModel {
  label: string;
  value: string;
  delta?: string;
  context?: string;
  tone: UiTone;
}

export interface CopilotStatusViewModel {
  loadsMonitored: number;
  activeAlerts: number;
  lastCheckLabel: string;
}

export interface PlantMiniViewModel {
  id: string;
  name: string;
  tone: UiTone;
  queueCount: number;
  cementPct: number;
}

/** Area group header for the /plants configuration page. */
export interface AreaConfigViewModel {
  id: string;
  name: string;
  externalId: string | null;
  status: AreaStatus;
  statusTone: UiTone;
  description: string | null;
  sortOrder: number;
  plantCount: number;
}

/** Plant registry row for the /plants configuration page. */
export interface PlantConfigViewModel {
  id: string;
  name: string;
  externalId: string | null;
  areaId: string;
  areaName: string;
  status: Plant["status"];
  statusTone: UiTone;
  lat: number;
  lng: number;
  locationLabel: string;
  addressLabel: string | null;
  address: Address | null;
  phone: string | null;
  operatingHoursStart: string | null;
  operatingHoursEnd: string | null;
  operatingHoursLabel: string | null;
  batchLaneCount: number;
  maxDailyCapacityYd: number | null;
  timezone: string | null;
  plantManagerName: string | null;
  plantManagerUserId: string | null;

  // Batch panel
  batchPanelIp: string | null;
  batchPanelPort: number | null;
  batchPanelProtocol: "tcp" | "modbus" | "api" | null;
  batchPanelVendor: string | null;
  batchPanelEnabled: boolean;
  batchPanelLabel: string | null;

  lastUpdateLabel: string;
}

/** Material catalog row for the /materials configuration page. */
export interface MaterialConfigViewModel {
  id: string;
  code: string;
  name: string;
  externalId: string | null;
  materialType: MaterialType;
  materialTypeLabel: string;
  subType: string | null;
  batchUom: string;
  inventoryUom: string;
  dosageUom: string;
  purchaseUom: string;
  status: MaterialStatus;
  statusTone: UiTone;
  sortOrder: number;
  plantCount: number;
  lastUpdateLabel: string;
}

/** Plant assignment row on the /materials/:id detail page. */
export interface PlantMaterialConfigViewModel {
  id: string;
  plantId: string;
  plantName: string;
  materialId: string;
  supplier: string | null;
  source: string | null;
  costPerUnit: number;
  costLabel: string;
  storageLocation: string | null;
  capacity: number | null;
  currentLevel: number | null;
  levelPct: number | null;
  reorderPoint: number | null;
  specificGravity: number | null;
  absorptionPct: number | null;
  currentMoisturePct: number | null;
}

export type DotComplianceStatus = "current" | "expiring_soon" | "expired" | "unknown";

/** Truck registry row for the /fleet configuration page. */
export interface FleetConfigViewModel {
  id: string;
  truckNumber: string;
  name: string;
  externalId: string | null;

  // Type & specs
  truckType: TruckType;
  truckTypeLabel: string;
  drumCapacityYd: number;
  chassisLabel: string | null;
  axleCount: number | null;
  gvwrLbs: number | null;
  tareLbs: number | null;
  transmissionType: TransmissionType | null;
  fuelType: FuelType | null;

  // Status
  status: TruckStatus;
  statusTone: UiTone;

  // Assignment
  homePlantId: string;
  homePlantName: string;
  currentPlantId: string | null;
  currentPlantName: string | null;
  assignmentType: TruckAssignmentType;
  ownershipType: TruckOwnershipType;

  // Driver
  driverId: string | null;
  driverName: string | null;

  // Registration
  vin: string | null;
  licensePlate: string | null;
  licensePlateState: string | null;
  registrationExpiry: Date | null;

  // Compliance
  dotInspectionExpiry: Date | null;
  dotComplianceStatus: DotComplianceStatus;
  registrationComplianceStatus: DotComplianceStatus;
  insuranceExpiry: Date | null;
  insuranceComplianceStatus: DotComplianceStatus;
  insuranceCarrier: string | null;

  // Telematics
  gpsDeviceId: string | null;
  gpsProvider: string | null;
  eldDeviceId: string | null;

  // Maintenance
  odometer: number | null;
  engineHours: number | null;
  lastPreventiveMaintenanceDate: Date | null;
  nextPreventiveMaintenanceMiles: number | null;
  pmStatus: "ok" | "due_soon" | "overdue" | "unknown";
  pmRemainingMiles: number | null;

  // Financial
  hourlyOperatingCost: number | null;

  // Chassis detail (for edit form)
  chassisMake: string | null;
  chassisModel: string | null;
  chassisYear: number | null;

  // Meta
  lastUpdateLabel: string;
}

/* ---- Fleet catalog (server-side pagination) ---- */

export interface TruckCatalogRow extends Truck {
  homePlantName: string;
  driverName: string | null;
}

export interface TruckCatalogPage {
  items: TruckCatalogRow[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface TruckCatalogSummary {
  total: number;
  active: number;
  down: number;
  dotWarnings: number;
  regWarnings: number;
  insWarnings: number;
  pmWarnings: number;
}

export interface FleetSummaryViewModel {
  total: number;
  enRoute: number;
  loading: number;
  atPlant: number;
  idle: number;
  down: number;
}

/* ------------------------------------------------------------------ */
/*  Dispatch page view-models                                         */
/* ------------------------------------------------------------------ */

export type TicketStage =
  | "queued"
  | "at_plant"
  | "loading"
  | "in_transit"
  | "at_site"
  | "pouring"
  | "returning"
  | "complete";

export interface DispatchTicketViewModel {
  id: string;
  code: string;
  stage: TicketStage;
  tone: UiTone;
  truckName: string | null;
  truckId: string | null;
  quantityYd: number;
  outcomeType: import("./entities").TicketOutcomeType | null;
  responsibility: import("./entities").TicketResponsibility | null;
  /** Stage-specific metric shown in the ticket row */
  metricLabel: string;
}

export type DispatchOrderState = "ready" | "needs_truck" | "blocked" | "covered";

export interface DispatchNextLoadViewModel {
  loadNumber: number;
  totalLoads: number;
  loadLabel: string;
  primaryOrderLineId: string | null;
  mixId: string | null;
  mixLabel: string | null;
  lineLoadNumber: number;
  lineTotalLoads: number;
  lineLoadLabel: string;
  quantityYd: number;
  scheduledTime: Date;
  scheduledTimeLabel: string;
}

export interface DispatchOrderViewModel {
  id: string;
  code: string;
  orderType: "standard" | "will_call";
  mixDescription: string;
  windowLabel: string;
  totalYd: number;
  deliveredYd: number;
  plantName: string;
  plantId: string;
  tone: UiTone;
  releasedAt: Date | null;
  heldAt: Date | null;
  remainingYd: number;
  inPipelineYd: number;
  dispatchState: DispatchOrderState;
  dispatchBlockReason: string | null;
  nextLoad: DispatchNextLoadViewModel | null;
  tickets: DispatchTicketViewModel[];
}

export type DispatchTimeGroup = "now" | "next_hour" | "later" | "completed";

export interface DispatchProjectViewModel {
  id: string;
  code: string;
  customerName: string;
  siteAddress: string;
  priority: UiTone;
  stageLabel: string;
  /** Human-readable reason behind the stageLabel (shown as subtitle on the project card) */
  stageReason?: string;
  urgencyLabel?: string;
  orders: DispatchOrderViewModel[];
  /** Copilot suggestions related to this project */
  suggestions: SuggestionViewModel[];
  timeGroup: DispatchTimeGroup;
}

export interface FleetSidebarTruckViewModel {
  id: string;
  name: string;
  driverInitial: string;
  /** Full driver display name, e.g. "J. Smith", or null if unassigned */
  driverName: string | null;
  /** Resolved driver worker ID, or null if unassigned */
  driverId: string | null;
  stage: TicketStage | "idle" | "down";
  tone: UiTone;
  statusLabel: string;
  assignedProjectCode: string | null;
  homePlantId: string;
  homePlantName: string;
  assignedPlantId: string | null;
  assignedPlantName: string | null;
  currentTicketCode: string | null;
  locationLabel: string;
  /** Key metric: ETA, drum time, idle duration, etc. */
  metricLabel: string;
  speedLabel: string;
  lastGpsUpdateLabel: string;
  lat: number;
  lng: number;
  heading: number;
  plantLabel: string | null;
  plantLat: number | null;
  plantLng: number | null;
  destinationLabel: string | null;
  destinationAddressLabel: string | null;
  destinationLat: number | null;
  destinationLng: number | null;
  /** True when driver is approaching DOT overtime limit */
  dotWarning?: boolean;
}

/* ------------------------------------------------------------------ */
/*  Plant capacity strip                                               */
/* ------------------------------------------------------------------ */

export type CapacityLevel = "available" | "near_capacity" | "over_committed";

export interface PlantCapacitySlotViewModel {
  hourLabel: string;
  loadCount: number;
  capacity: number;
  level: CapacityLevel;
  tone: UiTone;
  /** True for the slot matching the current hour — used for visual highlight */
  isCurrent: boolean;
}

export interface PlantCapacityViewModel {
  plantId: string;
  plantName: string;
  slots: PlantCapacitySlotViewModel[];
}

/* ------------------------------------------------------------------ */
/*  Ticket timeline                                                    */
/* ------------------------------------------------------------------ */

export interface TimelineTicketViewModel {
  ticketId: string;
  ticketCode: string;
  projectCode: string;
  stage: TicketStage;
  tone: UiTone;
  /** Minutes offset from "now" — positions the dot on the time axis (0–180) */
  minutesFromNow: number;
  tooltipLabel: string;
}

/* ------------------------------------------------------------------ */
/*  Fleet sidebar summary                                              */
/* ------------------------------------------------------------------ */

export interface FleetSidebarSummaryViewModel {
  total: number;
  active: number;
  idle: number;
  down: number;
  /** Drivers approaching DOT hours limit */
  dotWarningCount: number;
}

/* ------------------------------------------------------------------ */
/*  Plant dashboard view-models                                        */
/* ------------------------------------------------------------------ */

export type LaneStatus = "active" | "down" | "slow";

export interface LaneViewModel {
  laneNumber: number;
  status: LaneStatus;
  currentCycleTimeMin: number | null;
  tone: UiTone;
}

export interface SiloViewModel {
  id: string;
  materialName: string;
  fillPct: number;
  tonsRemaining: number;
  burnRateTonsPerHr: number;
  runwayHours: number;
  tone: UiTone;
  /** Scheduled replenishment ETA, if any (e.g. "2:00 PM") */
  deliveryEta?: string | null;
}

export interface TurnTimeEntryViewModel {
  id: string;
  truckCode: string;
  arrivalTime: string;
  queueWaitMin: number;
  batchMin: number;
  departLagMin: number;
  totalTurnMin: number;
  tone: UiTone;
}

export interface PlantDashboardViewModel {
  plant: PlantViewModel;
  lanesUp: number;
  lanesTotal: number;
  batchesToday: number;
  avgCycleTimeMin: number;
  utilizationPct: number;
  yardsBatchedToday: number;
  /** Average turn time across recent entries */
  avgTurnTimeMin: number;
  /** Longest recent turn time for the summary row */
  worstTurnTimeEntry: TurnTimeEntryViewModel | null;
  lanes: LaneViewModel[];
  silos: SiloViewModel[];
  turnTimeEntries: TurnTimeEntryViewModel[];
  suggestions: SuggestionViewModel[];
  capacity: PlantCapacitySlotViewModel[];
}

/* ------------------------------------------------------------------ */
/*  Plant ops listing view-models                                      */
/* ------------------------------------------------------------------ */

/** Rich plant card for the /plant-ops comparison listing. */
export interface PlantOpsCardViewModel {
  plant: PlantViewModel;
  lanesUp: number;
  lanesTotal: number;
  utilizationPct: number;
  throughputYdHr: number;
  avgTurnTimeMin: number;
  trucksOnYard: number;
  silos: SiloViewModel[];
  capacity: PlantCapacitySlotViewModel[];
  /** Copilot suggestions relevant to this plant */
  suggestions: SuggestionViewModel[];
}

/* ------------------------------------------------------------------ */
/*  Copilot page view-models                                           */
/* ------------------------------------------------------------------ */

export interface CopilotMetricsViewModel {
  totalSuggestions: number;
  pending: number;
  accepted: number;
  modified: number;
  ignored: number;
  /** accepted / (accepted + modified + ignored) */
  adoptionRate: number;
  /** modified / (accepted + modified) — 0 when denominator is 0 */
  overrideRate: number;
}

export interface DecisionLogEntryViewModel {
  id: string;
  title: string;
  type: string;
  severity: "critical" | "warning" | "info";
  tone: UiTone;
  dispatcherResponse: "accepted" | "modified" | "ignored";
  modification: string | null;
  respondedAt: string;
  confidenceLabel: string;
}

/* ------------------------------------------------------------------ */
/*  Driver schedule view-models (scheduling tool)                      */
/* ------------------------------------------------------------------ */

/** Driver profile — identity + defaults for scheduling. */
export interface DriverProfileViewModel {
  id: string;
  name: string;
  initials: string;
  homePlantId: string;
  homePlantName: string;
  /** HH:mm 24-hour format */
  defaultStartTime: string;
  /** Human-readable e.g. "5:00 AM" */
  defaultStartTimeLabel: string;
  hoursRemaining: number;
  hoursLimit: number;
  hosWarning: boolean;
}

/** A single day assignment for one driver. */
export interface DriverAssignmentViewModel {
  id: string;
  driverId: string;
  driverName: string;
  driverInitials: string;
  /** ISO date string: "2026-03-14" */
  date: string;
  /** HH:mm 24-hour format */
  startTime: string;
  /** Human-readable e.g. "5:00 AM" */
  startTimeLabel: string;
  /** Where the driver physically reports. */
  deadheadPlantId: string;
  deadheadPlantName: string;
  /** Where the driver runs loads from. */
  assignedPlantId: string;
  assignedPlantName: string;
  /** Driver is off for the day. */
  isOff: boolean;
  offReason: string | null;
  offReasonLabel: string | null;
  /** True when deadhead or assigned differs from driver's homePlant. */
  isModified: boolean;
}

/** Demand vs. supply per plant per day. */
export interface PlantCoverageViewModel {
  plantId: string;
  plantName: string;
  driversNeeded: number;
  driversAssigned: number;
  gap: number;
  tone: UiTone;
}

/** Roll-up for a single schedule date. */
export interface ScheduleDaySummaryViewModel {
  date: string;
  dateLabel: string;
  dayLabel: string;
  totalDrivers: number;
  assigned: number;
  off: number;
  unassigned: number;
  coverageGaps: number;
}

/* ------------------------------------------------------------------ */
/*  Worker config view-model (workforce management)                    */
/* ------------------------------------------------------------------ */

export interface WorkerConfigViewModel {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  initials: string;
  externalId: string | null;
  workerType: "driver" | "maintenance" | "support" | "yard";
  workerTypeLabel: string;
  status: "active" | "inactive" | "on_leave";
  statusTone: UiTone;

  // Contact
  phone: string | null;
  email: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;

  // License (drivers only)
  cdlNumber: string | null;
  cdlExpiry: Date | null;
  cdlExpiryStatus: "current" | "expiring_soon" | "expired" | "none";
  medicalCertExpiry: Date | null;
  medicalCertStatus: "current" | "expiring_soon" | "expired" | "none";

  // Assignment
  homePlantId: string;
  homePlantName: string;
  defaultStartTime: string;

  // HOS (drivers only)
  hoursDailyLimit: number | null;
  hoursWeeklyLimit: number | null;
  hoursUsedToday: number | null;
  hoursUsedThisWeek: number | null;
  hosWarning: boolean;

  // Pay & Payroll
  payRateType: string;
  payRate: number;
  payrollId: string | null;
  payrollSystem: string | null;

  // Employment
  hireDate: Date | null;
  certifications: string[];
  lastUpdateLabel: string;
}

/* ------------------------------------------------------------------ */
/*  Settings / Tenant view-models                                      */
/* ------------------------------------------------------------------ */

export interface TenantSettingsViewModel {
  // Organization tab
  id: string;
  slug: string;
  name: string;
  legalName: string | null;
  logoUrl: string | null;
  brandColor: string | null;
  primaryEmail: string;
  billingEmail: string | null;
  phone: string | null;
  website: string | null;
  address: Address | null;
  dotNumber: string | null;
  mcNumber: string | null;
  nrmcaMemberId: string | null;
  taxId: string | null;
  naicsCode: string | null;

  // Operations tab
  timezone: string;
  unitSystem: string;
  locale: string;
  currency: string;
  fiscalYearStartMonth: number;
  dispatchMode: string;
  copilotConfidenceThreshold: number;
  operationalDefaults: OperationalDefaults;
  serviceRadiusMiles: number | null;
  operatesOwnFleet: boolean;
  hasCentralDispatch: boolean;

  // Billing tab (read-only)
  planTier: string;
  planSeats: number;
  planPlantLimit: number;
  planTruckLimit: number;
  billingCurrency: string;
  billingProvider: string;
  stripeCustomerId: string | null;
  plantCount: number;
  fleetSize: number;
  driverCount: number;

  // Security tab
  ssoEnabled: boolean;
  ssoProvider: string | null;
  ssoConnectionId: string | null;
  ssoDomain: string | null;
  mfaRequired: boolean;
  dataRetentionDays: number;

  // Features
  features: FeatureFlags;

  // Status
  status: string;
}

/* ------------------------------------------------------------------ */
/*  Extra config view-model (surcharges, fees, services)               */
/* ------------------------------------------------------------------ */

/** Extra catalog row for the /extras configuration page. */
export interface ExtraConfigViewModel {
  id: string;
  code: string;
  name: string;
  externalId: string | null;
  extraType: ExtraType;
  extraTypeLabel: string;
  status: "active" | "inactive";
  statusTone: UiTone;
  calcMethod: ExtraCalcMethod;
  calcMethodLabel: string;
  calcRate: number;
  calcRateLabel: string;
  calcThreshold: number | null;
  calcThresholdLabel: string | null;
  trigger: ExtraTrigger;
  triggerLabel: string;
  appliesOnDays: number[] | null;
  appliesScheduleLabel: string | null;
  appliesAfterHour: number | null;
  appliesBeforeHour: number | null;
  waivable: boolean;
  sortOrder: number;
  lastUpdateLabel: string;
}

/* ------------------------------------------------------------------ */
/*  Additive config view-model (mix modifiers)                         */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Pricing config view-model                                          */
/* ------------------------------------------------------------------ */

export interface PriceCatalogRow extends Price {
  productName: string;
  scopeEntityName: string | null;
}

export interface PriceCatalogPage {
  items: PriceCatalogRow[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface MixCatalogPage {
  items: Mix[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface MixCatalogSummary {
  total: number;
  readyMix: number;
  asphalt: number;
  active: number;
  withPrice: number;
}

export interface MaterialCatalogPage {
  items: Material[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface ExtraCatalogPage {
  items: Extra[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface AdditiveCatalogPage {
  items: Additive[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PlantCatalogPage {
  items: Plant[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface CustomerCatalogPage {
  items: import("./entities").Customer[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface ProjectCatalogPage {
  items: import("./entities").Project[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface WorkerCatalogPage {
  items: import("./entities").Worker[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PriceCatalogSummary {
  totalRules: number;
  activeRules: number;
  draftRules: number;
  overrideRules: number;
  baseRules: number;
  waivedRules: number;
}

export interface PriceActivationPreviewNone {
  outcome: "none";
  message: string;
}

export interface PriceActivationPreviewReplaceable {
  outcome: "replaceable";
  message: string;
  existingPrice: Price;
  closesOn: Date;
}

export interface PriceActivationPreviewBlocked {
  outcome: "blocked";
  reason: "multiple_active_overlaps" | "legacy_tiered_rows" | "backdated_replacement";
  message: string;
  conflictingPrices: Price[];
}

export type PriceActivationPreview =
  | PriceActivationPreviewNone
  | PriceActivationPreviewReplaceable
  | PriceActivationPreviewBlocked;

export interface PriceConfigViewModel {
  id: string;
  productType: PriceProductType;
  productId: string;
  productName: string;
  productTypeLabel: string;
  scope: PriceScope;
  scopeId: string | null;
  scopeEntityName: string | null;
  scopeLabel: string;

  // Pricing
  pricePerUnit: number | null;
  pricePerUnitLabel: string | null;
  calcRate: number | null;
  calcMethod: string | null;
  calcRateLabel: string | null;
  calcMethodLabel: string | null;
  calcThreshold: number | null;
  calcThresholdLabel: string | null;
  waived: boolean;

  // Dates
  effectiveFrom: Date;
  effectiveFromLabel: string;
  effectiveTo: Date | null;
  effectiveToLabel: string | null;

  // Status
  status: PriceStatus;
  statusTone: UiTone;

  notes: string | null;
  createdBy: string | null;
  lastUpdateLabel: string;
}

/* ------------------------------------------------------------------ */
/*  Mix config view-models (mix designs, plant recipes, BOM)           */
/* ------------------------------------------------------------------ */

/** Mix catalog row for the /mix-designs configuration page. */
export interface MixConfigViewModel {
  id: string;
  code: string;
  name: string;
  externalId: string | null;
  businessLine: BusinessLine;
  businessLineLabel: string;
  status: MixStatus;
  statusTone: UiTone;
  specs: MixSpecs;
  specType: SpecType;
  specTypeLabel: string;
  specsLabel: string;
  dotSpec: string | null;
  category: string | null;
  tags: string[];
  specialInstructions: string | null;
  listPricePerUnit: number | null;
  priceLabel: string | null;
  unitOfMeasure: "yd" | "ton";
  sortOrder: number;
  lastUpdateLabel: string;
}

/** Plant recipe row on the /mix-designs/:id detail page. */
export interface PlantMixConfigViewModel {
  id: string;
  plantId: string;
  plantName: string;
  mixId: string;
  plantMixCode: string;
  materialCostPerUnit: number | null;
  materialCostLabel: string;
  plantPricePerUnit: number | null;
  plantPriceLabel: string;
  marginLabel: string | null;
  available: boolean;
  seasonal: boolean;
  seasonStart: string | null;
  seasonEnd: string | null;
  seasonLabel: string | null;
  dotApproved: boolean;
  dotJmfNumber: string | null;
  dotApprovalExpiry: Date | null;
  dotStatusLabel: string;
  materialCount: number;
}

/** Joined recipe material row returned by the mix comparison read model. */
export interface MixRecipeMaterialRow {
  id: string;
  plantMixId: string;
  plantMaterialId: string;
  materialId: string;
  materialName: string;
  materialCode: string;
  materialType: Material["materialType"];
  quantityPerUnit: number;
  quantityUom: string;
  sortOrder: number;
  notes: string | null;
}

/** One plant recipe plus its resolved material lines for comparison/detail views. */
export interface MixRecipeComparisonPlant {
  plantMix: PlantMix;
  plantName: string;
  materialCount: number;
  materials: MixRecipeMaterialRow[];
}

export interface MixRecipeComparison {
  mixId: string;
  plantRecipes: MixRecipeComparisonPlant[];
}

/** Recipe BOM line item for the recipe editor. */
export interface PlantMixMaterialViewModel {
  id: string;
  plantMixId: string;
  plantMaterialId: string;
  materialName: string;
  materialCode: string;
  materialType: string;
  quantityPerUnit: number;
  quantityUom: string;
  quantityLabel: string;
  sortOrder: number;
  notes: string | null;
}

/** Additive catalog row for the /additives configuration page. */
export interface AdditiveConfigViewModel {
  id: string;
  code: string;
  name: string;
  externalId: string | null;
  status: "active" | "inactive";
  statusTone: UiTone;
  defaultMaterialId: string | null;
  defaultMaterialName: string | null;
  defaultDosage: string | null;
  unitOfMeasure: string;
  pricePerUnit: number;
  priceLabel: string;
  compatibleMixIds: string[] | null;
  compatibleMixCount: number;
  affectsDrumTime: boolean;
  drumTimeAdjustMin: number | null;
  drumTimeLabel: string | null;
  sortOrder: number;
  lastUpdateLabel: string;
}

/* ------------------------------------------------------------------ */
/*  Customer config view-model (customer management)                   */
/* ------------------------------------------------------------------ */

/** Customer row for the /customers configuration page. */
export interface CustomerConfigViewModel {
  id: string;
  externalId: string | null;
  code: string;
  name: string;
  dba: string | null;

  // Classification
  status: CustomerStatus;
  statusTone: UiTone;
  customerType: CustomerType;
  customerTypeLabel: string;

  // Credit
  creditStatus: CreditStatus;
  creditStatusTone: UiTone;
  paymentTerms: PaymentTerms;
  paymentTermsLabel: string;
  priorityTier: PriorityTier;
  priorityTierLabel: string;
  creditLimit: number;
  creditUsed: number;
  overdueAmount: number;

  // Flags
  taxExempt: boolean;
  poRequired: boolean;

  // Contact
  phone: string | null;
  email: string | null;
  website: string | null;

  // Address
  billingAddress: Address | null;
  billingAddressLabel: string | null;
  mailingAddress: Address | null;

  // Operational
  defaultPlantId: string | null;
  defaultPlantName: string | null;
  salesRepId: string | null;
  parentCustomerId: string | null;

  // Tax
  taxExemptCertNo: string | null;
  taxExemptExpiry: Date | null;

  // Metrics
  ytdVolumeYd: number;
  lifetimeVolumeYd: number;
  avgMarginPct: number | null;
  avgSiteWaitMin: number | null;
  projectCount: number;

  // Notes
  notes: string | null;

  lastUpdateLabel: string;
}

/* ------------------------------------------------------------------ */
/*  Project config view-model                                          */
/* ------------------------------------------------------------------ */

/** Project row for the /projects configuration page. */
/* ------------------------------------------------------------------ */
/*  Order & Ticket management view-models                              */
/* ------------------------------------------------------------------ */

export type TicketStatusPhase =
  | "pre_dispatch"
  | "at_plant"
  | "in_transit"
  | "on_site"
  | "returning"
  | "terminal";

/** Order list row for the /orders queue and search views. */
export interface OrderListViewModel {
  id: string;
  orderNumber: string;
  externalId: string | null;
  businessLine: "ready_mix" | "asphalt";
  orderType: "standard" | "will_call";
  status: import("./entities").OrderStatus;
  statusTone: UiTone;
  priority: import("./entities").OrderPriority;
  priorityTone: UiTone;

  // Resolved names
  customerId: string;
  customerName: string;
  projectId: string;
  projectCode: string | null;
  projectName: string | null;
  plantId: string;
  plantName: string | null;

  // Primary product (derived from order_lines.lineType='primary' first row)
  primaryMixId: string | null;
  primaryMixName: string | null;
  // Per-line catalog labels (derived from order_lines)
  additiveIds: string[];
  additiveNames: string[];
  extraIds: string[];
  extraNames: string[];

  // Quantity
  quantityOrdered: number;
  quantityDelivered: number;
  quantityUnit: import("./entities").QuantityUnit;
  fillPct: number;
  fillPctLabel: string;
  loadSize: number | null;
  loadSpacingMin: number | null;

  // Pour
  pourType: import("./entities").PourType | null;
  pourTypeLabel: string | null;
  placementMethod: import("./entities").PlacementMethod | null;
  placementMethodLabel: string | null;

  // Scheduling
  deliveryDate: string;
  requestedTime: Date;
  requestedTimeLabel: string;

  // Contact
  siteContactName: string | null;
  siteContactPhone: string | null;

  // Commercial
  poNumber: string | null;
  quoteId: string | null;
  specialInstructions: string | null;

  // AI-native
  createdBy: import("./entities").DecisionSource;
  copilotConfidence: number | null;

  // Notes
  notes: string | null;

  // Lifecycle flags
  releasedAt: Date | null;
  heldAt: Date | null;

  // Derived
  ticketCount: number;
  lastUpdateLabel: string;
}

/** Per-order-line view-model used in the detail and create-form UIs. */
export interface OrderLineViewModel {
  id: string;
  lineNo: number;
  lineType: import("./entities").OrderLineType;
  productId: string;
  productLabel: string;
  projectLineId: string;
  parentOrderLineId: string | null;
  parentProductLabel: string | null;
  orderQty: number | null;
  unit: string;
  unitPrice: number;
  lineTotal: number;
  deliveredQty: number;
  remainingQty: number | null;
  status: import("./entities").OrderLineStatus;
  notes: string | null;
}

/** Extended order detail with lifecycle, copilot fields, and order lines. */
export interface OrderDetailViewModel extends OrderListViewModel {
  cancelledAt: Date | null;
  cancelReason: string | null;
  holdReason: string | null;
  salesRepId: string | null;
  createdByUserId: string | null;
  copilotReasoning: string | null;
  metadata: Record<string, unknown> | null;
  siteAddressLabel: string | null;
  accessNotes: string | null;
  maxTruckSize: import("./entities").MaxTruckSize | null;
  travelTimeMin: number | null;
  dispatchSiteContactName: string | null;
  dispatchSiteContactPhone: string | null;
  dispatchPourTypeLabel: string | null;
  dispatchPlacementMethodLabel: string | null;
  lines: OrderLineViewModel[];
}

/** Row for the daily reconciliation view. */
export interface ReconciliationRowViewModel {
  id: string;
  orderNumber: string;
  customerName: string;
  poNumber: string | null;
  quantityOrdered: number;
  quantityDelivered: number;
  quantityUnit: import("./entities").QuantityUnit;
  fillPct: number;
  fillPctLabel: string;
  fillTone: UiTone;
  status: import("./entities").OrderStatus;
  statusTone: UiTone;
  ticketCount: number;
  hasDiscrepancy: boolean;
}

/** Ticket list row for active tickets and search views. */
export interface TicketListViewModel {
  id: string;
  ticketNumber: string;
  externalId: string | null;
  status: import("./entities").TicketStatus;
  statusTone: UiTone;
  statusPhase: TicketStatusPhase;
  billingStatus: import("./entities").BillingStatus;
  billingStatusTone: UiTone;
  voidedAt: Date | null;
  outcomeType: import("./entities").TicketOutcomeType | null;
  responsibility: import("./entities").TicketResponsibility | null;

  // Relationships (resolved)
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  projectId: string | null;
  projectCode: string | null;
  plantId: string;
  plantName: string;
  truckId: string | null;
  truckNumber: string | null;
  driverId: string | null;
  driverName: string | null;
  mixId: string;
  mixName: string;

  // Load
  loadNumber: number | null;
  totalLoads: number | null;
  loadLabel: string;
  quantityYd: number;
  quantityBatched: number | null;
  quantityDischarged: number | null;
  quantityReturned: number | null;
  fulfilledQuantityYd: number | null;
  quantityUnit: import("./entities").QuantityUnit;

  // Scheduling
  scheduledTime: Date;
  scheduledTimeLabel: string;

  // Derived
  cycleTimeMin: number | null;
  cycleTimeLabel: string;
  isShortLoad: boolean;
  isOvertime: boolean;
  dischargeTimeExceeded: boolean;

  // AI-native
  createdBy: import("./entities").DecisionSource;
  copilotConfidence: number | null;

  lastUpdateLabel: string;
}

export interface TicketLineViewModel {
  id: string;
  ticketId: string;
  lineNo: number;
  lineType: import("./entities").TicketLineType;
  orderLineId: string | null;
  projectLineId: string | null;
  productId: string;
  productLabel: string;
  plannedQty: number | null;
  shippedQty: number | null;
  dischargedQty: number | null;
  returnedQty: number | null;
  billableQty: number | null;
  unit: string;
  unitPrice: number | null;
  amount: number | null;
  source: import("./entities").TicketLineSource;
  waived: boolean;
  notes: string | null;
}

/** Full ticket detail with all timestamps, QC, exceptions. */
export interface TicketDetailViewModel extends TicketListViewModel {
  plantMixId: string | null;
  quantityOrdered: number | null;
  cumulativeDelivered: number | null;

  // Lifecycle timestamps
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

  // Batch data
  actualWeights: Record<string, number> | null;
  targetWeights: Record<string, number> | null;
  waterTotal: number | null;
  waterWithheld: number | null;
  maxWaterAllowedAtSite: number | null;
  waterAddedAtSite: number | null;

  // QC
  slump: number | null;
  airContent: number | null;
  concreteTemperature: number | null;
  ambientTemperature: number | null;
  unitWeight: number | null;

  // ASTM C94
  timeLimitForDischarge: number | null;

  // Return tracking
  returnReason: import("./entities").ReturnReason | null;
  returnNotes: string | null;
  returnDisposition: import("./entities").ReturnDisposition | null;

  // Outcome (unified exception audit)
  outcomeAt: Date | null;
  outcomeReason: string | null;
  outcomeNotes: string | null;
  outcomeBy: string | null;

  // Void (billing clerk action)
  voidedBy: string | null;
  voidReason: string | null;

  // POD
  customerSignature: string | null;
  signedByName: string | null;
  signedAt: Date | null;

  // Wait & fees
  waitTimeMin: number | null;
  shortLoadFee: number | null;
  waitTimeFee: number | null;
  overtimeSurcharge: number | null;

  // AI-native extended
  copilotReasoning: string | null;
  dispatcherOverride: boolean;
  overrideDetails: string | null;
  predictedEtaToSite: number | null;
  predictedDrumTime: number | null;
  predictedWaitAtSite: number | null;
  predictedRoundTrip: number | null;

  lines: TicketLineViewModel[];

  // Notes
  notes: string | null;
}

/** Single event in a ticket's lifecycle timeline. */
export interface TicketTimelineEventViewModel {
  label: string;
  timestamp: Date | null;
  timestampLabel: string;
  isCompleted: boolean;
  elapsedFromPrevLabel: string | null;
}

/* ------------------------------------------------------------------ */
/*  Project config view-model                                          */
/* ------------------------------------------------------------------ */

export interface ProjectConfigViewModel {
  id: string;
  externalId: string | null;
  code: string;
  name: string;

  // Customer
  customerId: string;
  customerName: string;

  // Status
  status: ProjectStatus;
  statusTone: UiTone;

  // Location
  siteAddress: Address;
  siteAddressLabel: string;
  county: string | null;
  lat: number | null;
  lng: number | null;
  accessNotes: string | null;
  maxTruckSize: MaxTruckSize | null;

  // Pour Info
  pourType: PourType | null;
  pourTypeLabel: string | null;
  placementMethod: PlacementMethod | null;
  placementMethodLabel: string | null;
  segment: Segment | null;
  segmentLabel: string | null;
  defaultMixId: string | null;
  defaultMixName: string | null;

  // Volume
  estimatedVolumeYd: number | null;
  deliveredVolumeYd: number;
  volumeProgressLabel: string;

  // Scheduling
  startDate: string | null;
  estimatedEndDate: string | null;
  dateRangeLabel: string | null;
  preferredDeliveryWindow: string | null;
  loadSpacingMin: number | null;

  // Commercial
  poNumber: string | null;
  contractId: string | null;
  isDotJob: boolean;
  isPrevailingWage: boolean;

  // Operations
  defaultPlantId: string | null;
  defaultPlantName: string | null;
  travelTimeMin: number | null;
  siteContactName: string | null;
  siteContactPhone: string | null;
  salesRepId: string | null;

  // Notes
  notes: string | null;

  lastUpdateLabel: string;
}

/* ------------------------------------------------------------------ */
/*  Project Line view-model                                            */
/* ------------------------------------------------------------------ */

export interface ProjectLineViewModel {
  id: string;
  projectId: string;
  lineNo: number;
  lineType: import("./entities").ProjectLineType;
  productId: string;
  productCode: string | null;
  productName: string;
  committedQty: number | null;
  committedUnit: string;
  committedUnitPrice: number;
  committedUnitPriceLabel: string;
  committedTotal: number | null;
  committedTotalLabel: string;
  deliveredQty: number;
  deliveredQtyLabel: string;
  remainingQty: number | null;
  fillPct: number | null;
  status: import("./entities").ProjectLineStatus;
  statusTone: UiTone;
  sourcePriceScope: import("./entities").PriceSourceScope | null;
  /** "from area" / "(project negotiated)" — short badge text for the UI */
  sourceBadgeLabel: string | null;
  notes: string | null;
}
