import type { SystemEvent } from "@dcop/types";

import { CircuitBreaker } from "./circuit-breaker";

export type AdapterSystemType = "dispatch" | "batch" | "gps" | "crm" | "qc" | "accounting";

export interface AdapterConfig {
  adapterId: string;
  tenantId: string;
  vendor: string;
  systemType: AdapterSystemType;
  credentials: Record<string, string>;
  pollIntervalMs: number;
  circuitBreaker?: {
    failureThreshold?: number;
    resetTimeoutMs?: number;
    halfOpenMaxAttempts?: number;
  };
}

export interface AdapterMetrics {
  eventsEmitted: number;
  errorsTotal: number;
  lastLatencyMs: number;
  latencySum: number;
  latencyCount: number;
}

export interface AdapterHealth {
  adapterId: string;
  tenantId: string;
  vendor: string;
  systemType: AdapterSystemType;
  status: "healthy" | "degraded" | "disconnected" | "error";
  lastSuccessfulSync: Date | null;
  lastError: string | null;
  lastErrorTime: Date | null;
  eventsEmittedTotal: number;
  avgLatencyMs: number;
  circuitBreakerState: "closed" | "open" | "half-open";
}

export type AdapterEventHandler = (events: SystemEvent[]) => Promise<void>;

export abstract class BaseAdapter {
  protected readonly circuitBreaker: CircuitBreaker;
  protected readonly metrics: AdapterMetrics = {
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

  constructor(protected readonly config: AdapterConfig) {
    this.circuitBreaker = new CircuitBreaker({
      failureThreshold: config.circuitBreaker?.failureThreshold ?? 5,
      resetTimeoutMs: config.circuitBreaker?.resetTimeoutMs ?? 60_000,
      halfOpenMaxAttempts: config.circuitBreaker?.halfOpenMaxAttempts ?? 3,
    });
  }

  protected abstract testConnection(): Promise<void>;
  protected abstract fetchRawData(): Promise<unknown[]>;
  protected abstract transformToEvents(rawData: unknown[]): SystemEvent[];

  async start(emit: AdapterEventHandler) {
    await this.testConnection();
    this.running = true;

    const poll = async () => {
      if (!this.running) {
        return;
      }

      const startedAt = Date.now();

      try {
        const rawData = await this.circuitBreaker.execute(() => this.fetchRawData());
        const events = this.transformToEvents(rawData);

        if (events.length > 0) {
          await emit(events);
        }

        const latency = Date.now() - startedAt;
        this.metrics.eventsEmitted += events.length;
        this.metrics.lastLatencyMs = latency;
        this.metrics.latencySum += latency;
        this.metrics.latencyCount += 1;
        this.lastSuccessfulSync = new Date();
        this.lastError = null;
      } catch (error) {
        this.metrics.errorsTotal += 1;
        this.lastError = String(error);
        this.lastErrorTime = new Date();
      }
    };

    await poll();
    this.pollTimer = setInterval(poll, this.config.pollIntervalMs);
  }

  async stop() {
    this.running = false;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  getHealth(): AdapterHealth {
    const averageLatency = this.metrics.latencyCount > 0
      ? Math.round(this.metrics.latencySum / this.metrics.latencyCount)
      : 0;

    let status: AdapterHealth["status"] = "healthy";
    if (this.circuitBreaker.currentState === "open") {
      status = "disconnected";
    } else if (this.lastError && !this.lastSuccessfulSync) {
      status = "error";
    } else if (this.lastError) {
      status = "degraded";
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
      avgLatencyMs: averageLatency,
      circuitBreakerState: this.circuitBreaker.currentState,
    };
  }
}
