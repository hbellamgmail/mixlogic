export interface CircuitBreakerConfig {
  failureThreshold: number;
  resetTimeoutMs: number;
  halfOpenMaxAttempts: number;
}

export class CircuitOpenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CircuitOpenError";
  }
}

export class CircuitBreaker {
  private state: "closed" | "open" | "half-open" = "closed";
  private failureCount = 0;
  private lastFailureTime = 0;
  private halfOpenAttempts = 0;

  constructor(private readonly config: CircuitBreakerConfig) {}

  get currentState() {
    return this.state;
  }

  async execute<T>(operation: () => Promise<T>) {
    if (this.state === "open") {
      if (Date.now() - this.lastFailureTime >= this.config.resetTimeoutMs) {
        this.state = "half-open";
        this.halfOpenAttempts = 0;
      } else {
        throw new CircuitOpenError("Circuit is open.");
      }
    }

    try {
      const result = await operation();
      this.handleSuccess();
      return result;
    } catch (error) {
      this.handleFailure();
      throw error;
    }
  }

  private handleSuccess() {
    if (this.state === "half-open") {
      this.halfOpenAttempts += 1;
      if (this.halfOpenAttempts >= this.config.halfOpenMaxAttempts) {
        this.state = "closed";
        this.failureCount = 0;
      }
      return;
    }

    this.failureCount = 0;
  }

  private handleFailure() {
    this.failureCount += 1;
    this.lastFailureTime = Date.now();

    if (this.state === "half-open" || this.failureCount >= this.config.failureThreshold) {
      this.state = "open";
    }
  }
}
