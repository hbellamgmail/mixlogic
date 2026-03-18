export type DispatchDateCheck =
  | { result: "ok" }
  | { result: "block"; message: string };

/**
 * Check whether dispatching is allowed for an order with the given delivery date.
 * Blocks dispatch for past-dated orders (delivery date before today).
 *
 * Pure function — no side effects. Safe to run on both server and client.
 */
export function checkDispatchDate(
  deliveryDate: string,
  now?: Date,
): DispatchDateCheck {
  const today = now ?? new Date();
  // Compare calendar dates only (ignore time)
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  if (deliveryDate < todayStr) {
    return {
      result: "block",
      message: `Cannot dispatch for a past delivery date (${deliveryDate}).`,
    };
  }

  return { result: "ok" };
}
