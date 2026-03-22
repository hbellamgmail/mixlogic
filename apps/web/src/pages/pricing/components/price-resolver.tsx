import type { Additive, Customer, Extra, Job, Mix, Plant, PriceScope } from "@dcop/types";
import { useState, useMemo } from "react";
import { Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/format";
import { priceScopeLabel } from "@/lib/status-maps";
import { trpc } from "@/lib/trpc";

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

interface PriceResolverProps {
  mixes: Mix[];
  additives: Additive[];
  extras: Extra[];
  customers: Customer[];
  jobs: Job[];
  plants: Plant[];
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function PriceResolver({
  mixes, additives, extras, customers, jobs, plants,
}: PriceResolverProps) {
  const [productType, setProductType] = useState<"mix" | "additive" | "extra">("mix");
  const [productId, setProductId] = useState("");
  const [plantId, setPlantId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [jobId, setJobId] = useState("");
  const [orderDate, setOrderDate] = useState(new Date().toISOString().slice(0, 10));
  const [quantity, setQuantity] = useState<string>("");

  // Build scope chain from selections (most specific → least)
  const scopeChain = useMemo(() => {
    const chain: Array<{ scope: PriceScope; scopeId: string | null }> = [];
    if (jobId) chain.push({ scope: "job", scopeId: jobId });
    if (customerId) chain.push({ scope: "customer", scopeId: customerId });
    if (plantId) chain.push({ scope: "plant", scopeId: plantId });
    chain.push({ scope: "base", scopeId: null });
    return chain;
  }, [jobId, customerId, plantId]);

  const canResolve = !!productId && scopeChain.length > 0 && !!orderDate;

  const resolveQuery = trpc.pricing.resolve.useQuery(
    {
      productType,
      productId,
      scopeChain,
      orderDate: new Date(orderDate),
      quantity: quantity ? Number(quantity) : undefined,
    },
    { enabled: false }, // manual trigger only
  );

  function handleResolve() {
    if (canResolve) resolveQuery.refetch();
  }

  // Product options based on type
  const productOptions = productType === "mix"
    ? mixes.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` }))
    : productType === "additive"
      ? additives.map((a) => ({ value: a.id, label: `${a.code} — ${a.name}` }))
      : extras.map((e) => ({ value: e.id, label: `${e.code} — ${e.name}` }));

  const result = resolveQuery.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Price Resolution Preview</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Inputs */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Product Type</Label>
            <Select
              value={productType}
              onValueChange={(v) => { setProductType(v as any); setProductId(""); }}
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
                {productOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Plant</Label>
            <Select value={plantId} onValueChange={setPlantId}>
              <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Any</SelectItem>
                {plants.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Customer</Label>
            <Select value={customerId} onValueChange={setCustomerId}>
              <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Any</SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Job</Label>
            <Select value={jobId} onValueChange={setJobId}>
              <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Any</SelectItem>
                {jobs.map((j) => (
                  <SelectItem key={j.id} value={j.id}>{j.code} — {j.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Order Date</Label>
            <Input
              type="date"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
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
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button onClick={handleResolve} disabled={!canResolve || resolveQuery.isFetching}>
              <Search className="mr-2 h-4 w-4" />
              {resolveQuery.isFetching ? "Resolving..." : "Resolve"}
            </Button>
          </div>
        </div>

        {/* Result */}
        {resolveQuery.isFetched && (
          <div className="mt-4 rounded-md border p-4 space-y-3">
            {result ? (
              <>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium">Resolved Price:</span>
                  <span className="text-lg font-bold">
                    {result.price.pricePerUnit != null
                      ? formatCurrency(result.price.pricePerUnit)
                      : result.price.waived
                        ? "Waived"
                        : result.price.calcRate != null
                          ? `${result.price.calcRate} (${result.price.calcMethod})`
                          : "—"}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Matched at:</span>
                  <Badge variant="success">{priceScopeLabel[result.matchedScope]}</Badge>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Searched:</span>
                  <div className="flex gap-1">
                    {result.searchedScopes.map((s) => (
                      <Badge
                        key={s}
                        variant={s === result.matchedScope ? "success" : "secondary"}
                      >
                        {priceScopeLabel[s]}
                      </Badge>
                    ))}
                  </div>
                </div>
                {result.price.notes && (
                  <p className="text-xs text-muted-foreground">Note: {result.price.notes}</p>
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
