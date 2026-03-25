export interface PricingSubmitError {
  kind: "overlap";
  title: string;
  message: string;
}

const PRICE_OVERLAP_PREFIX = "Active prices cannot overlap";

export function getPricingSubmitError(error: unknown): PricingSubmitError | null {
  const message = error instanceof Error ? error.message : "";
  if (!message.includes(PRICE_OVERLAP_PREFIX)) return null;

  return {
    kind: "overlap",
    title: "This active rule overlaps an existing active rule",
    message:
      "Only one active rule can apply to the same product, pricing level, and date window. Adjust the dates, confirm a replacement, or save this one as a draft.",
  };
}
