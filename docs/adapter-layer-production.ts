// ================================================================
// packages/adapters/src/base/circuit-breaker.ts
// ================================================================

export interface CircuitBreakerConfig {
  failureThreshold: number;   // how many failures before opening
  resetTimeoutMs: number;     // how long to wait before trying again
  halfOpenMaxAttempts: number; // how many test requests in half-open state
}

export class CircuitBreaker {
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  private failureCount = 0;
  private lastFailureTime = 0;
  private halfOpenAttempts = 0;

  constructor(private config: CircuitBreakerConfig) {}

  get currentState() { return this.state; }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    // If circuit is open, check if enough time passed to try again
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime > this.config.resetTimeoutMs) {
        this.state = 'half-open';
        this.halfOpenAttempts = 0;
      } else {
        throw new CircuitOpenError(
          `Circuit open. Next retry in ${Math.round((this.config.resetTimeoutMs - (Date.now() - this.lastFailureTime)) / 1000)}s`
        );
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    if (this.state === 'half-open') {
      this.halfOpenAttempts++;
      // Need multiple successes in half-open to fully close
      if (this.halfOpenAttempts >= this.config.halfOpenMaxAttempts) {
        this.state = 'closed';
        this.failureCount = 0;
      }
    } else {
      this.failureCount = 0;
    }
  }

  private onFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    if (this.failureCount >= this.config.failureThreshold) {
      this.state = 'open';
    }
    // If we fail in half-open, go straight back to open
    if (this.state === 'half-open') {
      this.state = 'open';
    }
  }
}

class CircuitOpenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CircuitOpenError';
  }
}


// ================================================================
// packages/adapters/src/base/adapter.ts
// ================================================================

import { CircuitBreaker } from './circuit-breaker';
import { z } from 'zod';
import type { SystemEvent } from '@your-app/types';

// Every adapter reports its health
export interface AdapterHealth {
  adapterId: string;
  tenantId: string;
  vendor: string;
  systemType: 'dispatch' | 'batch' | 'gps' | 'crm' | 'qc' | 'accounting';
  status: 'healthy' | 'degraded' | 'disconnected' | 'error';
  lastSuccessfulSync: Date | null;
  lastError: string | null;
  lastErrorTime: Date | null;
  eventsEmittedTotal: number;
  eventsEmittedLast5Min: number;
  avgLatencyMs: number;
  circuitBreakerState: 'closed' | 'open' | 'half-open';
}

// Every adapter tracks its own metrics
export interface AdapterMetrics {
  eventsEmitted: number;
  errorsTotal: number;
  lastLatencyMs: number;
  latencySum: number;
  latencyCount: number;
}

export interface AdapterConfig {
  adapterId: string;
  tenantId: string;
  vendor: string;
  systemType: 'dispatch' | 'batch' | 'gps' | 'crm' | 'qc' | 'accounting';
  credentials: Record<string, string>;
  pollIntervalMs: number;
  // Circuit breaker settings (sensible defaults)
  circuitBreaker?: {
    failureThreshold?: number;    // default: 5
    resetTimeoutMs?: number;      // default: 60_000 (1 min)
    halfOpenMaxAttempts?: number;  // default: 3
  };
}

export abstract class BaseAdapter {
  protected circuitBreaker: CircuitBreaker;
  protected metrics: AdapterMetrics = {
    eventsEmitted: 0,
    errorsTotal: 0,
    lastLatencyMs: 0,
    latencySum: 0,
    latencyCount: 0,
  };
  protected lastSuccessfulSync: Date | null = null;
  protected lastError: string | null = null;
  protected lastErrorTime: Date | null = null;
  protected running = false;
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor(protected config: AdapterConfig) {
    this.circuitBreaker = new CircuitBreaker({
      failureThreshold: config.circuitBreaker?.failureThreshold ?? 5,
      resetTimeoutMs: config.circuitBreaker?.resetTimeoutMs ?? 60_000,
      halfOpenMaxAttempts: config.circuitBreaker?.halfOpenMaxAttempts ?? 3,
    });
  }

  // ---- Abstract methods: each vendor implements these ----

  // Test the connection (validate credentials, check API reachability)
  protected abstract testConnection(): Promise<void>;

  // Fetch latest data from the external system
  // Returns raw data in whatever format the vendor uses
  protected abstract fetchRawData(): Promise<unknown[]>;

  // Transform vendor-specific data into your standard events
  // This is where the "translation" happens
  protected abstract transformToEvents(rawData: unknown[]): SystemEvent[];

  // ---- Concrete methods: shared by all adapters ----

  async start(emit: (events: SystemEvent[]) => Promise<void>): Promise<void> {
    // Test connection first
    try {
      await this.testConnection();
      this.running = true;
      console.log(`[${this.config.adapterId}] Connected to ${this.config.vendor}`);
    } catch (error) {
      this.lastError = String(error);
      this.lastErrorTime = new Date();
      throw new Error(
        `[${this.config.adapterId}] Failed to connect to ${this.config.vendor}: ${error}`
      );
    }

    // Start polling loop
    const poll = async () => {
      if (!this.running) return;

      const startTime = Date.now();

      try {
        // Circuit breaker wraps the actual API call
        const rawData = await this.circuitBreaker.execute(
          () => this.fetchRawData()
        );

        // Transform vendor data to your standard format
        const events = this.transformToEvents(rawData);

        // Validate every event before emitting (Layer 3)
        const validEvents = this.validateEvents(events);

        if (validEvents.length > 0) {
          await emit(validEvents);
        }

        // Update metrics
        const latency = Date.now() - startTime;
        this.metrics.eventsEmitted += validEvents.length;
        this.metrics.lastLatencyMs = latency;
        this.metrics.latencySum += latency;
        this.metrics.latencyCount++;
        this.lastSuccessfulSync = new Date();
        this.lastError = null;

      } catch (error) {
        this.metrics.errorsTotal++;
        this.lastError = String(error);
        this.lastErrorTime = new Date();

        // Don't log every single circuit-open skip
        if (error instanceof CircuitOpenError) {
          // Circuit is open, silently waiting for reset timeout
        } else {
          console.error(
            `[${this.config.adapterId}] Poll error:`,
            String(error)
          );
        }
      }
    };

    // First poll immediately, then on interval
    await poll();
    this.pollTimer = setInterval(poll, this.config.pollIntervalMs);
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  // Validate events against schema before emitting
  private validateEvents(events: SystemEvent[]): SystemEvent[] {
    const valid: SystemEvent[] = [];
    for (const event of events) {
      try {
        // Basic structural validation
        if (!event.type || !event.tenantId || !event.timestamp) {
          console.warn(
            `[${this.config.adapterId}] Dropping malformed event:`,
            JSON.stringify(event).slice(0, 200)
          );
          continue;
        }
        valid.push(event);
      } catch (error) {
        console.warn(
          `[${this.config.adapterId}] Validation failed for event:`,
          String(error)
        );
        // Bad events go to dead letter (logged, not emitted)
      }
    }
    return valid;
  }

  // Report current health status
  getHealth(): AdapterHealth {
    const avgLatency = this.metrics.latencyCount > 0
      ? Math.round(this.metrics.latencySum / this.metrics.latencyCount)
      : 0;

    let status: AdapterHealth['status'];
    const cbState = this.circuitBreaker.currentState;

    if (cbState === 'open') {
      status = 'disconnected';
    } else if (cbState === 'half-open') {
      status = 'degraded';
    } else if (this.lastError && this.lastSuccessfulSync) {
      // Circuit closed but had recent errors
      const timeSinceError = Date.now() - (this.lastErrorTime?.getTime() ?? 0);
      status = timeSinceError < 300_000 ? 'degraded' : 'healthy';
    } else if (!this.lastSuccessfulSync) {
      status = 'error';
    } else {
      status = 'healthy';
    }

    return {
      adapterId: this.config.adapterId,
      tenantId: this.config.tenantId,
      vendor: this.config.vendor,
      systemType: this.config.systemType,
      status,
      lastSuccessfulSync: this.lastSuccessfulSync,
      lastError: this.lastError,
      lastErrorTime: this.lastErrorTime,
      eventsEmittedTotal: this.metrics.eventsEmitted,
      eventsEmittedLast5Min: 0, // implement with sliding window counter
      avgLatencyMs: avgLatency,
      circuitBreakerState: cbState,
    };
  }
}


// ================================================================
// packages/adapters/src/gps/samsara.ts
// Example: Samsara GPS adapter
// ================================================================

import { BaseAdapter, AdapterConfig } from '../base/adapter';
import type { SystemEvent, TruckPositionEvent } from '@your-app/types';

interface SamsaraVehicle {
  id: string;
  name: string;
  gps: {
    latitude: number;
    longitude: number;
    speedMilesPerHour: number;
    headingDegrees: number;
    time: string; // ISO timestamp
  };
  // ... other Samsara-specific fields
}

export class SamsaraGpsAdapter extends BaseAdapter {
  private baseUrl = 'https://api.samsara.com/v1';
  private lastSeenTimestamps = new Map<string, string>();

  constructor(config: AdapterConfig) {
    super({
      ...config,
      vendor: 'samsara',
      systemType: 'gps',
      pollIntervalMs: config.pollIntervalMs || 30_000, // 30s default for GPS
    });
  }

  protected async testConnection(): Promise<void> {
    const response = await fetch(`${this.baseUrl}/fleet/vehicles`, {
      headers: { 'Authorization': `Bearer ${this.config.credentials.apiKey}` },
    });
    if (!response.ok) {
      throw new Error(`Samsara auth failed: ${response.status}`);
    }
  }

  protected async fetchRawData(): Promise<SamsaraVehicle[]> {
    const response = await fetch(`${this.baseUrl}/fleet/vehicles/locations`, {
      headers: { 'Authorization': `Bearer ${this.config.credentials.apiKey}` },
      signal: AbortSignal.timeout(10_000), // 10s timeout — don't wait forever
    });

    if (!response.ok) {
      throw new Error(`Samsara API error: ${response.status}`);
    }

    const data = await response.json();
    return data.vehicles ?? [];
  }

  protected transformToEvents(rawVehicles: SamsaraVehicle[]): SystemEvent[] {
    const events: TruckPositionEvent[] = [];

    for (const vehicle of rawVehicles) {
      // Skip if we already processed this exact timestamp (dedup)
      const lastSeen = this.lastSeenTimestamps.get(vehicle.id);
      if (lastSeen === vehicle.gps.time) continue;
      this.lastSeenTimestamps.set(vehicle.id, vehicle.gps.time);

      // Skip if GPS data is clearly invalid
      if (!vehicle.gps.latitude || !vehicle.gps.longitude) continue;
      if (Math.abs(vehicle.gps.latitude) > 90) continue;
      if (Math.abs(vehicle.gps.longitude) > 180) continue;

      events.push({
        id: `${this.config.tenantId}:${vehicle.id}:${vehicle.gps.time}`,
        type: 'truck.position',
        tenantId: this.config.tenantId,
        timestamp: new Date(vehicle.gps.time),
        source: this.config.adapterId,
        sourceSystem: 'samsara',
        truckExternalId: vehicle.id,
        lat: vehicle.gps.latitude,
        lng: vehicle.gps.longitude,
        speed: vehicle.gps.speedMilesPerHour,
        heading: vehicle.gps.headingDegrees,
        drumRpm: null, // Samsara doesn't provide this
      });
    }

    return events;
  }
}


// ================================================================
// packages/adapters/src/manager.ts
// Adapter Manager — orchestrates all adapter instances
// ================================================================

import type { BaseAdapter, AdapterHealth } from './base/adapter';
import type { SystemEvent } from '@your-app/types';
import { SamsaraGpsAdapter } from './gps/samsara';
// import { ConcreteGoDispatchAdapter } from './dispatch/concretego';
// import { CloudBatchAdapter } from './batch/cloudbatch';
// ... more adapters

interface TenantAdapterConfig {
  tenantId: string;
  adapters: Array<{
    vendor: string;
    systemType: string;
    credentials: Record<string, string>;
    pollIntervalMs?: number;
  }>;
}

// Factory function — creates the right adapter class based on vendor name
function createAdapter(config: any): BaseAdapter {
  switch (config.vendor) {
    case 'samsara': return new SamsaraGpsAdapter(config);
    // case 'verizon_connect': return new VerizonConnectGpsAdapter(config);
    // case 'concretego': return new ConcreteGoDispatchAdapter(config);
    // case 'cloudbatch': return new CloudBatchAdapter(config);
    default: throw new Error(`Unknown vendor: ${config.vendor}`);
  }
}

export class AdapterManager {
  // Key: "tenantId:vendor" → adapter instance
  private adapters = new Map<string, BaseAdapter>();
  private eventHandler: (events: SystemEvent[]) => Promise<void>;

  constructor(eventHandler: (events: SystemEvent[]) => Promise<void>) {
    this.eventHandler = eventHandler;
  }

  // Start all adapters for a tenant
  async startTenant(tenantConfig: TenantAdapterConfig): Promise<void> {
    for (const adapterConf of tenantConfig.adapters) {
      const key = `${tenantConfig.tenantId}:${adapterConf.vendor}`;

      // Don't start duplicates
      if (this.adapters.has(key)) {
        console.warn(`Adapter ${key} already running, skipping`);
        continue;
      }

      try {
        const adapter = createAdapter({
          adapterId: key,
          tenantId: tenantConfig.tenantId,
          ...adapterConf,
        });

        await adapter.start(this.eventHandler);
        this.adapters.set(key, adapter);
        console.log(`[AdapterManager] Started ${key}`);
      } catch (error) {
        // One adapter failing to start doesn't stop others
        console.error(`[AdapterManager] Failed to start ${key}:`, error);
        // Could: retry later, alert admin, mark tenant as partially connected
      }
    }
  }

  // Stop all adapters for a tenant (e.g. tenant deleted or paused)
  async stopTenant(tenantId: string): Promise<void> {
    for (const [key, adapter] of this.adapters) {
      if (key.startsWith(`${tenantId}:`)) {
        await adapter.stop();
        this.adapters.delete(key);
        console.log(`[AdapterManager] Stopped ${key}`);
      }
    }
  }

  // Get health of all adapters (for your internal dashboard)
  getAllHealth(): AdapterHealth[] {
    return Array.from(this.adapters.values()).map(a => a.getHealth());
  }

  // Get health for one tenant (for customer-facing status)
  getTenantHealth(tenantId: string): AdapterHealth[] {
    return Array.from(this.adapters.entries())
      .filter(([key]) => key.startsWith(`${tenantId}:`))
      .map(([, adapter]) => adapter.getHealth());
  }
}


// ================================================================
// apps/worker/src/index.ts
// Worker entry point — starts the adapter manager
// ================================================================

/*
import { AdapterManager } from '@your-app/adapters';
import { redis, sqs } from '@your-app/db';

// Event handler: when an adapter emits events, send them to SQS and Redis
async function handleEvents(events: SystemEvent[]) {
  for (const event of events) {
    // High-frequency GPS updates → Redis only (not PostgreSQL)
    if (event.type === 'truck.position') {
      await redis.hset(
        `truck:${event.tenantId}:${event.truckExternalId}`,
        {
          lat: String(event.lat),
          lng: String(event.lng),
          speed: String(event.speed),
          heading: String(event.heading),
          lastUpdate: event.timestamp.toISOString(),
        }
      );
      // Notify API server for WebSocket push
      await redis.publish('truck_update', JSON.stringify(event));
    }

    // Business state changes → SQS → PostgreSQL
    if (event.type === 'ticket.status_changed' || event.type === 'batch.complete') {
      await sqs.sendMessage({
        QueueUrl: process.env.EVENTS_QUEUE_URL!,
        MessageBody: JSON.stringify(event),
        MessageGroupId: event.tenantId, // FIFO: events for same tenant in order
      });
    }

    // Everything → S3 archive (buffered, flushed periodically)
    eventBuffer.push(event);
  }
}

// Load tenant configs from database and start adapters
const manager = new AdapterManager(handleEvents);

// On startup: load all tenant configs and start their adapters
const tenantConfigs = await db.select().from(tenantAdapterConfigs);
for (const config of tenantConfigs) {
  await manager.startTenant(config);
}

// Periodically report health to Redis (API server reads this for dashboard)
setInterval(async () => {
  const health = manager.getAllHealth();
  await redis.set('adapter_health', JSON.stringify(health));
}, 10_000); // every 10 seconds

// Flush event buffer to S3 every 5 minutes
setInterval(async () => {
  if (eventBuffer.length > 0) {
    await writeToS3AsParquet(eventBuffer);
    eventBuffer = [];
  }
}, 300_000);

console.log('Worker started. Adapters running:', manager.getAllHealth().length);
*/
