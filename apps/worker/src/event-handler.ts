import type { SystemEvent } from "@dcop/types";

export async function handleEvents(
  events: SystemEvent[],
  logger: { info: (...args: unknown[]) => void },
) {
  const summary = events.reduce<Record<string, number>>((acc, event) => {
    acc[event.type] = (acc[event.type] ?? 0) + 1;
    return acc;
  }, {});

  logger.info("Handled events", summary);
}
