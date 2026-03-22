import type { Additive, Area, Customer, Extra, Job, Mix, Plant, Price, PriceScope } from "@dcop/types";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { dateOnlyToUtcDate, formatCurrency, formatDateOnly, localDateStr } from "@/lib/format";
import { priceScopeLabel } from "@/lib/status-maps";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const NONE_VALUE = "__none__";

interface PriceResolverProps {
  mixes: Mix[];
  additives: Additive[];
  extras: Extra[];
  areas: Area[];
  customers: Customer[];
  jobs: Job[];
  plants: Plant[];
}

function buildLookupMap<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

function resolveScopeName(
  scope: PriceScope,
  scopeId: string | null,
  lookups: {
    areaMap: Map<string, Area>;
    customerMap: Map<string, Customer>;
    jobMap: Map<string, Job>;
    plantMap: Map<string, Plant>;
  },
): string | null {
  if (!scopeId) return null;
  if (scope === "area") return lookups.areaMap.get(scopeId)?.name ?? scopeId;
  if (scope === "customer") return lookups.customerMap.get(scopeId)?.name ?? scopeId;
  if (scope === "job") {
    const job = lookups.jobMap.get(scopeId);
    return job ? `${job.code} — ${job.name}` : scopeId;
  }
  if (scope === "plant") return lookups.plantMap.get(scopeId)?.name ?? scopeId;
  return scopeId;
}

function formatResolvedPrice(price: Price): string {
  if (price.pricePerUnit != null) return formatCurrency(price.pricePerUnit);
  if (price.waived) return "Waived";
  if (price.calcRate != null) {
    if (price.calcMethod === "percentage") return `${price.calcRate}%`;
    if (price.calcMethod === "multiplier") return `${price.calcRate}x`;
    return `${formatCurrency(price.calcRate)}${price.calcMethod ? ` (${price.calcMethod})` : ""}`;
  }
  return "—";
}

export function PriceResolver({
  mixes,
  additives,
  extras,
  areas,
  customers,
  jobs,
  plants,
}: PriceResolverProps) {
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;
  const [productType, setProductType] = useState<"mix" | "additive" | "extra">("mix");
  const [productId, setProductId] = useState("");
  const [areaId, setAreaId] = useState("");
  const [plantId, setPlantId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [jobId, setJobId] = useState("");
  const [orderDate, setOrderDate] = useState(() => localDateStr(tz));
  const [quantity, setQuantity] = useState("");

  const areaMap = useMemo(() => buildLookupMap(areas), [areas]);
  const customerMap = useMemo(() => buildLookupMap(customers), [customers]);
  const jobMap = useMemo(() => buildLookupMap(jobs), [jobs]);
  const plantMap = useMemo(() => buildLookupMap(plants), [plants]);
  const lookups = { areaMap, customerMap, jobMap, plantMap };

  const derivedAreaId = areaId || (plantId ? (plantMap.get(plantId)?.areaId ?? "") : "");

  const scopeChain = useMemo(() => {
    const chain: Array<{ scope: PriceScope; scopeId: string | null }> = [];
    if (jobId) chain.push({ scope: "job", scopeId: jobId });
    if (customerId) chain.push({ scope: "customer", scopeId: customerId });
    if (plantId) chain.push({ scope: "plant", scopeId: plantId });
    if (derivedAreaId) chain.push({ scope: "area", scopeId: derivedAreaId });
    chain.push({ scope: "base", scopeId: null });
    return chain;
  }, [customerId, derivedAreaId, jobId, plantId]);

  const canResolve = !!productId && !!orderDate;

  const resolveQuery = trpc.pricing.resolve.useQuery(
    {
      productType,
      productId,
      scopeChain,
      orderDate: dateOnlyToUtcDate(orderDate),
      quantity: quantity ? Number(quantity) : undefined,
    },
    { enabled: false },
  );

  function handleResolve() {
    if (canResolve) resolveQuery.refetch();
  }

  const productOptions = productType === "mix"
    ? mixes.map((mix) => ({ value: mix.id, label: `${mix.code} — ${mix.name}` }))
    : productType === "additive"
      ? additives.map((additive) => ({ value: additive.id, label: `${additive.code} — ${additive.name}` }))
      : extras.map((extra) => ({ value: extra.id, label: `${extra.code} — ${extra.name}` }));

  const result = resolveQuery.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Price Resolution Preview</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Product Type</Label>
            <Select
              value={productType}
              onValueChange={(value) => {
                setProductType(value as "mix" | "additive" | "extra");
                setProductId("");
              }}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mix">Mix</SelectItem>
                <SelectItem value="additive">Additive</SelectItem>
                <SelectItem value="extra">Extra</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Product</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
              <SelectContent>
                {productOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="space-y-2">
            <Label>Area</Label>
            <Select
              value={areaId || NONE_VALUE}
              onValueChange={(value) => setAreaId(value === NONE_VALUE ? "" : value)}
            >
              <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>Any</SelectItem>
                {areas.map((area) => (
                  <SelectItem key={area.id} value={area.id}>{area.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Plant</Label>
            <Select
              value={plantId || NONE_VALUE}
              onValueChange={(value) => setPlantId(value === NONE_VALUE ? "" : value)}
            >
              <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>Any</SelectItem>
                {plants.map((plant) => (
                  <SelectItem key={plant.id} value={plant.id}>{plant.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Customer</Label>
            <Select
              value={customerId || NONE_VALUE}
              onValueChange={(value) => setCustomerId(value === NONE_VALUE ? "" : value)}
            >
              <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>Any</SelectItem>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>{customer.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Job</Label>
            <Select
              value={jobId || NONE_VALUE}
              onValueChange={(value) => setJobId(value === NONE_VALUE ? "" : value)}
            >
              <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>Any</SelectItem>
                {jobs.map((job) => (
                  <SelectItem key={job.id} value={job.id}>{job.code} — {job.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Area pricing uses the selected area. If area is blank, the resolver falls back to the selected plant&apos;s area when available.
        </p>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Order Date</Label>
            <Input
              type="date"
              value={orderDate}
              onChange={(event) => setOrderDate(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Quantity (optional)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="yd"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button onClick={handleResolve} disabled={!canResolve || resolveQuery.isFetching}>
              <Search className="mr-2 h-4 w-4" />
              {resolveQuery.isFetching ? "Resolving..." : "Resolve"}
            </Button>
          </div>
        </div>

        {resolveQuery.isFetched && (
          <div className="mt-4 space-y-3 rounded-md border p-4">
            {result ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-medium">Resolved Price:</span>
                  <span className="text-lg font-bold">{formatResolvedPrice(result.price)}</span>
                  <Badge variant={result.resolutionSource === "legacy" ? "secondary" : "success"}>
                    {result.resolutionSource === "legacy" ? "Legacy Fallback" : "Unified Price"}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Matched at:</span>
                  <Badge variant="success">{priceScopeLabel[result.matchedScope]}</Badge>
                  {result.price.scopeId && (
                    <span className="text-muted-foreground">
                      {resolveScopeName(result.matchedScope, result.price.scopeId, lookups)}
                    </span>
                  )}
                </div>

                <div className="grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Matched Row:</span>{" "}
                    <span className="font-medium">{result.price.id}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Effective Window:</span>{" "}
                    <span className="font-medium">
                      {formatDateOnly(result.price.effectiveFrom)}
                      {" → "}
                      {result.price.effectiveTo ? formatDateOnly(result.price.effectiveTo) : "Open"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Tier:</span>{" "}
                    <span className="font-medium">
                      {result.price.minQuantity != null ? `>= ${result.price.minQuantity} yd` : "Any quantity"}
                    </span>
                  </div>
                  {result.price.calcThreshold != null && (
                    <div>
                      <span className="text-muted-foreground">Threshold:</span>{" "}
                      <span className="font-medium">{result.price.calcThreshold}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 text-sm">
                  <span className="text-muted-foreground">Resolution Path:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {result.searchedChain.map((entry) => {
                      const isMatch =
                        entry.scope === result.matchedScope &&
                        (entry.scope === "base" || entry.scopeId === result.price.scopeId);
                      const scopeName = resolveScopeName(entry.scope, entry.scopeId, lookups);
                      return (
                        <Badge
                          key={`${entry.scope}:${entry.scopeId ?? "base"}`}
                          variant={isMatch ? "success" : "secondary"}
                        >
                          {priceScopeLabel[entry.scope]}
                          {scopeName ? ` · ${scopeName}` : ""}
                        </Badge>
                      );
                    })}
                  </div>
                </div>

                {result.price.notes && (
                  <p className="text-xs text-muted-foreground">Note: {result.price.notes}</p>
                )}
                {result.resolutionSource === "legacy" && (
                  <p className="text-xs text-muted-foreground">
                    No unified price row matched, so the preview fell back to the legacy product pricing columns.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                No price found for the selected product and scope chain.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
