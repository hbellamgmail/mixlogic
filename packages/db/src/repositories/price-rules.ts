import type { Price, PriceScope } from "@dcop/types";

export interface PriceScopeChainEntry {
  scope: PriceScope;
  scopeId: string | null;
}

export const PRICE_SCOPE_PRECEDENCE: Record<PriceScope, number> = {
  job: 0,
  customer: 1,
  plant: 2,
  area: 3,
  base: 4,
};

function normalizeScopeEntry(entry: PriceScopeChainEntry): PriceScopeChainEntry | null {
  if (entry.scope === "base") {
    return { scope: "base", scopeId: null };
  }
  if (!entry.scopeId) {
    return null;
  }
  return entry;
}

export function normalizePriceScopeChain(scopeChain: PriceScopeChainEntry[]): PriceScopeChainEntry[] {
  const deduped = new Map<string, PriceScopeChainEntry>();

  for (const entry of scopeChain) {
    const normalized = normalizeScopeEntry(entry);
    if (!normalized) continue;
    deduped.set(`${normalized.scope}:${normalized.scopeId ?? ""}`, normalized);
  }

  if (!deduped.has("base:")) {
    deduped.set("base:", { scope: "base", scopeId: null });
  }

  return [...deduped.values()].sort(
    (a, b) => PRICE_SCOPE_PRECEDENCE[a.scope] - PRICE_SCOPE_PRECEDENCE[b.scope],
  );
}

export function selectResolvedPriceCandidate(
  candidates: Price[],
  scopeChain: PriceScopeChainEntry[],
  quantity?: number,
): Price | null {
  const normalizedScopeChain = normalizePriceScopeChain(scopeChain);
  const priorityMap = new Map(
    normalizedScopeChain.map((entry, index) => [`${entry.scope}:${entry.scopeId ?? ""}`, index]),
  );

  const matchingCandidates = candidates
    .filter((candidate) => quantity == null || candidate.minQuantity == null || candidate.minQuantity <= quantity)
    .sort((a, b) => {
      const aPriority = priorityMap.get(`${a.scope}:${a.scopeId ?? ""}`) ?? Number.MAX_SAFE_INTEGER;
      const bPriority = priorityMap.get(`${b.scope}:${b.scopeId ?? ""}`) ?? Number.MAX_SAFE_INTEGER;
      if (aPriority !== bPriority) return aPriority - bPriority;

      const minQtyDiff = (b.minQuantity ?? 0) - (a.minQuantity ?? 0);
      if (minQtyDiff !== 0) return minQtyDiff;

      const effectiveFromDiff = b.effectiveFrom.getTime() - a.effectiveFrom.getTime();
      if (effectiveFromDiff !== 0) return effectiveFromDiff;

      const aEffectiveTo = a.effectiveTo?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const bEffectiveTo = b.effectiveTo?.getTime() ?? Number.MAX_SAFE_INTEGER;
      if (aEffectiveTo !== bEffectiveTo) return aEffectiveTo - bEffectiveTo;

      return b.updatedAt.getTime() - a.updatedAt.getTime();
    });

  return matchingCandidates[0] ?? null;
}

export function priceDateRangesOverlap(
  leftFrom: Date,
  leftTo: Date | null,
  rightFrom: Date,
  rightTo: Date | null,
): boolean {
  const leftToMs = leftTo?.getTime() ?? Number.MAX_SAFE_INTEGER;
  const rightToMs = rightTo?.getTime() ?? Number.MAX_SAFE_INTEGER;
  return leftFrom.getTime() <= rightToMs && rightFrom.getTime() <= leftToMs;
}
