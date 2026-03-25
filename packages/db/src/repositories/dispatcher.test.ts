import assert from "node:assert/strict";
import test from "node:test";

import { getTenantTimezoneBoundsForRange } from "./dispatcher";

test("getTenantTimezoneBoundsForRange honors tenant timezone boundaries across DST", () => {
  const { start, end } = getTenantTimezoneBoundsForRange(
    "2026-03-08",
    "2026-03-08",
    "America/Chicago",
  );

  assert.equal(start.toISOString(), "2026-03-08T06:00:00.000Z");
  assert.equal(end.toISOString(), "2026-03-09T05:00:00.000Z");
});
