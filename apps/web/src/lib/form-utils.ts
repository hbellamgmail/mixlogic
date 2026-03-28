/** Convert empty/whitespace-only strings to null for nullable DB fields. */
export function emptyToNull(v: string | null | undefined): string | null {
  return v && v.trim() ? v.trim() : null;
}

/** Convert NaN (from empty number inputs) to null. */
export function nanToNull(v: number | null | undefined): number | null {
  return v != null && !Number.isNaN(v) ? v : null;
}

/* ------------------------------------------------------------------ */
/*  Friendly field labels for Zod validation paths                     */
/* ------------------------------------------------------------------ */

const FIELD_LABELS: Record<string, string> = {
  name: "Company Name",
  legalName: "Legal Name",
  logoUrl: "Logo URL",
  brandColor: "Brand Color",
  primaryEmail: "Primary Email",
  billingEmail: "Billing Email",
  phone: "Phone",
  website: "Website",
  "address.street": "Street address",
  "address.city": "City",
  "address.state": "State",
  "address.zip": "ZIP code",
  "address.country": "Country",
  dotNumber: "DOT Number",
  mcNumber: "MC Number",
  taxId: "Tax ID",
  naicsCode: "NAICS Code",
  nrmcaMemberId: "NRMCA Member ID",
  timezone: "Timezone",
  locale: "Locale",
  currency: "Currency",
  fiscalYearStartMonth: "Fiscal Year Start Month",
  dispatchMode: "Dispatch Mode",
  copilotConfidenceThreshold: "Copilot Confidence Threshold",
  serviceRadiusMiles: "Service Radius",
  "operationalDefaults.defaultDrumTimeLimitMin": "Drum Time Limit",
  "operationalDefaults.shortLoadThresholdYd": "Short Load Threshold",
  "operationalDefaults.overtimeStartHour": "Overtime Start Hour",
  "operationalDefaults.saturdayRateMultiplier": "Saturday Rate Multiplier",
  "operationalDefaults.defaultPourWindowMin": "Pour Window",
  "operationalDefaults.minLoadSizeYd": "Min Load Size",
  "operationalDefaults.maxLoadsPerTruck": "Max Loads/Truck",
  "operationalDefaults.washoutTimeSec": "Washout Time",
};

function labelForPath(path: (string | number)[]): string {
  const key = path.join(".");
  return FIELD_LABELS[key] ?? path.map((s) => String(s)).join(" > ");
}

interface ZodIssue {
  path: (string | number)[];
  message: string;
  code?: string;
}

/**
 * Parse a tRPC/Zod error into a user-friendly string.
 *
 * tRPC serializes Zod validation failures as a JSON array in `err.message`.
 * This function extracts the field-level issues and returns a readable summary.
 */
export function formatMutationError(err: unknown): string {
  if (!(err instanceof Error)) return "Something went wrong. Please try again.";

  // tRPC puts Zod issues as JSON in the message
  try {
    const issues: ZodIssue[] = JSON.parse(err.message);
    if (Array.isArray(issues) && issues.length > 0) {
      const lines = issues.map((issue) => {
        const label = labelForPath(issue.path);
        const msg = friendlyMessage(issue);
        return `${label}: ${msg}`;
      });
      return lines.join("\n");
    }
  } catch {
    // not JSON — fall through
  }

  // Fallback: use the raw message but clean it up
  const msg = err.message;
  if (msg.length > 200) return "Validation failed. Please check the highlighted fields and try again.";
  return msg;
}

function friendlyMessage(issue: ZodIssue): string {
  const m = issue.message;
  if (m === "Required") return "is required";
  if (m === "Invalid url") return "must be a valid URL";
  if (m === "Invalid email") return "must be a valid email";
  if (m.startsWith("String must contain at least")) return "is required";
  if (m.startsWith("Expected string, received null")) return "is required";
  if (m.startsWith("Expected string, received undefined")) return "is required";
  if (m.startsWith("Expected number, received")) return "must be a number";
  return m.toLowerCase();
}
