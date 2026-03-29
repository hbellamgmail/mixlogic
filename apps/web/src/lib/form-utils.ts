import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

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
  validation?: string;
}

type ErrorWithValidationData = Error & {
  data?: {
    zodIssues?: ZodIssue[] | null;
  };
  shape?: {
    data?: {
      zodIssues?: ZodIssue[] | null;
    };
  };
};

function isZodIssueArray(value: unknown): value is ZodIssue[] {
  return Array.isArray(value) && value.every((issue) =>
    issue != null &&
    typeof issue === "object" &&
    Array.isArray((issue as ZodIssue).path) &&
    typeof (issue as ZodIssue).message === "string",
  );
}

export function extractValidationIssues(err: unknown): ZodIssue[] {
  if (err && typeof err === "object") {
    const issueData = (err as ErrorWithValidationData).data?.zodIssues
      ?? (err as ErrorWithValidationData).shape?.data?.zodIssues;
    if (isZodIssueArray(issueData)) return issueData;
  }

  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message);
      if (isZodIssueArray(parsed)) return parsed;
    } catch {
      // not serialized JSON — fall through
    }
  }

  return [];
}

export function applyValidationIssues<TFieldValues extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<TFieldValues>,
) {
  const issues = extractValidationIssues(err);

  for (const issue of issues) {
    if (issue.path.length === 0) continue;
    setError(issue.path.join(".") as Path<TFieldValues>, {
      type: "server",
      message: friendlyMessage(issue),
    });
  }

  return issues;
}

/**
 * Summarize a mutation error for toast-level UI.
 */
export function formatMutationError(err: unknown): string {
  const issues = extractValidationIssues(err);
  if (issues.length === 1) {
    const issue = issues[0];
    if (!issue) return "Please check the highlighted fields and try again.";
    return `${labelForPath(issue.path)}: ${friendlyMessage(issue)}`;
  }
  if (issues.length > 1) {
    return `Please fix ${issues.length} highlighted fields and try again.`;
  }

  if (!(err instanceof Error)) return "Something went wrong. Please try again.";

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
  return m.endsWith(".") ? m.slice(0, -1) : m;
}
