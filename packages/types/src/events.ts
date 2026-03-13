import type { TicketStatus } from "./entities";

export interface BaseEvent {
  id: string;
  tenantId: string;
  timestamp: Date;
  source: string;
  sourceSystem: string;
}

export interface TruckPositionEvent extends BaseEvent {
  type: "truck.position";
  truckExternalId: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  drumRpm: number | null;
}

export interface TicketStatusEvent extends BaseEvent {
  type: "ticket.status_changed";
  ticketExternalId: string;
  oldStatus: TicketStatus | null;
  newStatus: TicketStatus;
  metadata: Record<string, unknown>;
}

export interface BatchCompleteEvent extends BaseEvent {
  type: "batch.complete";
  ticketExternalId: string;
  plantExternalId: string;
  actualWeights: Record<string, number>;
  waterAdded: number;
  batchDurationSec: number;
}

export interface PlantStatusEvent extends BaseEvent {
  type: "plant.status";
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
