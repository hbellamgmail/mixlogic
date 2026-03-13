import { createLogger } from "../logger";

const logger = createLogger("shared:compact-archive");

export async function handler() {
  logger.info("Archive compaction placeholder executed.");

  return {
    archived: 0,
    status: "noop",
  };
}
