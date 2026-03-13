export function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function toIsoTimestamp(value: Date | string) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}
