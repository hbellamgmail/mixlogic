import type { Material, PlantMixConfigViewModel, PlantMixMaterial } from "@dcop/types";
import { useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const typeGroupOrder: { key: string; label: string }[] = [
  { key: "cement", label: "Cementitious" },
  { key: "scm", label: "SCMs" },
  { key: "coarse_aggregate", label: "Coarse Aggregate" },
  { key: "fine_aggregate", label: "Fine Aggregate" },
  { key: "water", label: "Water" },
  { key: "admixture", label: "Admixtures" },
  { key: "fiber", label: "Fibers" },
  { key: "pigment", label: "Pigments" },
];

const uomLabels: Record<string, string> = {
  lbs: "lbs",
  oz: "oz",
  tons: "tons",
  bags: "bags",
  fl_oz: "fl oz",
  gal: "gal",
};

const typeBadgeVariant: Record<string, "info" | "secondary" | "warning" | "success"> = {
  cement: "info",
  scm: "info",
  coarse_aggregate: "secondary",
  fine_aggregate: "secondary",
  water: "success",
  admixture: "warning",
  fiber: "secondary",
  pigment: "secondary",
};

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface RecipeCompareProps {
  plantMixes: PlantMixConfigViewModel[];
  materials: Material[];
  unitOfMeasure: string;
}

type ViewMode = "absolute" | "percent";

/** One row in the comparison matrix. */
interface MatrixRow {
  materialId: string;
  materialName: string;
  materialCode: string;
  materialType: string;
  uom: string;
  /** Quantity per plant mix ID. Missing = plant doesn't use this material. */
  byPlant: Record<string, number>;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function RecipeCompare({ plantMixes, materials, unitOfMeasure }: RecipeCompareProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("absolute");
  const [highlightVariance, setHighlightVariance] = useState(true);

  // ---- Fetch all recipes in parallel ----
  // Use individual queries per plantMix. tRPC batches them automatically.
  const recipeQueries = plantMixes.map((pm) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    trpc.mix.plantMix.materials.list.useQuery(
      { plantMixId: pm.id },
      { enabled: !!pm.id },
    ),
  );

  // Also fetch plant materials for each plant to resolve plantMaterialId → materialId
  const uniquePlantIds = [...new Set(plantMixes.map((pm) => pm.plantId))];
  const plantMaterialQueries = uniquePlantIds.map((plantId) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    trpc.material.plantMaterial.listByPlant.useQuery(
      { plantId },
      { enabled: !!plantId },
    ),
  );

  const isLoading =
    recipeQueries.some((q) => q.isLoading) ||
    plantMaterialQueries.some((q) => q.isLoading);

  // ---- Build lookups ----
  const materialMap = useMemo(
    () => new Map(materials.map((m) => [m.id, m])),
    [materials],
  );

  // plantMaterialId → materialId
  const pmToMaterialId = useMemo(() => {
    const map = new Map<string, string>();
    for (const q of plantMaterialQueries) {
      for (const pm of q.data ?? []) {
        map.set(pm.id, pm.materialId);
      }
    }
    return map;
  }, [plantMaterialQueries]);

  // ---- Build the matrix ----
  const { rows, plantTotals } = useMemo(() => {
    // Collect all materials used across all recipes
    const materialRows = new Map<string, MatrixRow>();

    plantMixes.forEach((pm, idx) => {
      const items: PlantMixMaterial[] = recipeQueries[idx]?.data ?? [];
      for (const item of items) {
        const matId = pmToMaterialId.get(item.plantMaterialId);
        if (!matId) continue;
        const mat = materialMap.get(matId);
        if (!mat) continue;

        let row = materialRows.get(matId);
        if (!row) {
          row = {
            materialId: matId,
            materialName: mat.name,
            materialCode: mat.code,
            materialType: mat.materialType,
            uom: item.quantityUom,
            byPlant: {},
          };
          materialRows.set(matId, row);
        }
        row.byPlant[pm.id] = item.quantityPerUnit;
      }
    });

    // Sort rows by type group order, then by name
    const typeOrder = new Map(typeGroupOrder.map((g, i) => [g.key, i]));
    const sorted = Array.from(materialRows.values()).sort((a, b) => {
      const ta = typeOrder.get(a.materialType) ?? 99;
      const tb = typeOrder.get(b.materialType) ?? 99;
      if (ta !== tb) return ta - tb;
      return a.materialName.localeCompare(b.materialName);
    });

    // Compute totals per plant (lbs only for simplicity, group by UOM)
    const totals: Record<string, Record<string, number>> = {};
    for (const pm of plantMixes) {
      totals[pm.id] = {};
    }
    for (const row of sorted) {
      for (const pm of plantMixes) {
        const qty = row.byPlant[pm.id];
        if (qty != null) {
          totals[pm.id][row.uom] = (totals[pm.id][row.uom] ?? 0) + qty;
        }
      }
    }

    return { rows: sorted, plantTotals: totals };
  }, [plantMixes, recipeQueries, pmToMaterialId, materialMap]);

  // ---- Group rows by type for section headers ----
  const groupedRows = useMemo(() => {
    const groups: { key: string; label: string; rows: MatrixRow[] }[] = [];
    let currentType = "";
    for (const row of rows) {
      if (row.materialType !== currentType) {
        currentType = row.materialType;
        const groupDef = typeGroupOrder.find((g) => g.key === currentType);
        groups.push({
          key: currentType,
          label: groupDef?.label ?? currentType,
          rows: [],
        });
      }
      groups[groups.length - 1].rows.push(row);
    }
    return groups;
  }, [rows]);

  // ---- Compute grand total per plant (for % mode) ----
  const grandTotalByPlant = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const pm of plantMixes) {
      let total = 0;
      for (const row of rows) {
        // Only sum lbs for percentage (most common UOM)
        if (row.uom === "lbs" && row.byPlant[pm.id] != null) {
          total += row.byPlant[pm.id];
        }
      }
      totals[pm.id] = total;
    }
    return totals;
  }, [plantMixes, rows]);

  // ---- Variance detection ----
  function getVarianceClass(row: MatrixRow, pmId: string): string {
    if (!highlightVariance) return "";
    const qty = row.byPlant[pmId];
    if (qty == null) return "";

    const values = Object.values(row.byPlant);
    if (values.length < 2) return "";
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    if (avg === 0) return "";
    const pctDiff = Math.abs((qty - avg) / avg) * 100;

    if (pctDiff > 10) return "text-destructive font-semibold";
    if (pctDiff > 5) return "text-amber-500 font-medium";
    return "";
  }

  function formatQty(qty: number, uom: string, pmId: string): string {
    if (viewMode === "percent") {
      const total = grandTotalByPlant[pmId];
      if (uom !== "lbs" || total === 0) {
        return `${qty.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${uomLabels[uom] ?? uom}`;
      }
      const pct = (qty / total) * 100;
      return `${pct.toFixed(1)}%`;
    }
    return `${qty.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${uomLabels[uom] ?? uom}`;
  }

  const uomLabel = unitOfMeasure === "yd" ? "yd\u00B3" : "ton";

  if (plantMixes.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center py-12 text-center">
        <p className="text-sm text-muted-foreground">
          No plants assigned yet. Assign plants on the Plant Recipes tab first.
        </p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Loading recipes for comparison...
      </p>
    );
  }

  if (rows.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center py-12 text-center">
        <p className="text-sm text-muted-foreground">
          No recipes found. Add recipe materials to plant assignments first.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1">
          <Button
            variant={viewMode === "absolute" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("absolute")}
          >
            Absolute
          </Button>
          <Button
            variant={viewMode === "percent" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("percent")}
          >
            % of Batch
          </Button>
        </div>
        <Button
          variant={highlightVariance ? "default" : "outline"}
          size="sm"
          onClick={() => setHighlightVariance(!highlightVariance)}
        >
          <ArrowUpDown className="mr-1.5 h-3.5 w-3.5" />
          Variance
        </Button>
        <span className="text-xs text-muted-foreground">
          {plantMixes.length} plant{plantMixes.length !== 1 ? "s" : ""} &middot; {rows.length} material{rows.length !== 1 ? "s" : ""} &middot; per {uomLabel}
        </span>
      </div>

      {/* Variance legend */}
      {highlightVariance && (
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />
            &gt;5% from avg
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-destructive" />
            &gt;10% from avg
          </span>
        </div>
      )}

      {/* Matrix table */}
      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 z-10 bg-card min-w-[200px]">Material</TableHead>
              {plantMixes.map((pm) => (
                <TableHead key={pm.id} className="whitespace-nowrap text-center min-w-[120px]">
                  <div className="font-medium">{pm.plantName}</div>
                  <div className="text-[10px] text-muted-foreground font-normal">
                    {pm.plantPriceLabel}
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {groupedRows.map((group) => (
              <>
                {/* Group header row */}
                <TableRow key={`group-${group.key}`} className="bg-muted/30">
                  <TableCell
                    colSpan={plantMixes.length + 1}
                    className="sticky left-0 z-10 bg-muted/30 py-1.5"
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {group.label}
                    </span>
                  </TableCell>
                </TableRow>

                {/* Material rows */}
                {group.rows.map((row) => (
                  <TableRow key={row.materialId}>
                    <TableCell className="sticky left-0 z-10 bg-card">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{row.materialName}</span>
                        <Badge
                          variant={typeBadgeVariant[row.materialType] ?? "secondary"}
                          className="hidden sm:inline-flex text-[9px]"
                        >
                          {row.materialType.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-muted-foreground">{row.materialCode}</div>
                    </TableCell>
                    {plantMixes.map((pm) => {
                      const qty = row.byPlant[pm.id];
                      return (
                        <TableCell
                          key={pm.id}
                          className={cn(
                            "text-center text-sm tabular-nums",
                            qty == null && "text-muted-foreground",
                            qty != null && getVarianceClass(row, pm.id),
                          )}
                        >
                          {qty != null ? formatQty(qty, row.uom, pm.id) : "\u2014"}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </>
            ))}

            {/* Totals row */}
            <TableRow className="border-t-2 font-semibold">
              <TableCell className="sticky left-0 z-10 bg-card">
                <span className="text-sm">Batch Total</span>
              </TableCell>
              {plantMixes.map((pm) => {
                const uomTotals = plantTotals[pm.id] ?? {};
                const parts = Object.entries(uomTotals)
                  .filter(([, qty]) => qty > 0)
                  .map(([uom, qty]) => `${qty.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${uomLabels[uom] ?? uom}`);
                return (
                  <TableCell key={pm.id} className="text-center text-sm tabular-nums">
                    {parts.length > 0 ? parts.join(" + ") : "\u2014"}
                  </TableCell>
                );
              })}
            </TableRow>

            {/* Price row */}
            <TableRow className="text-muted-foreground">
              <TableCell className="sticky left-0 z-10 bg-card">
                <span className="text-sm">Plant Price</span>
              </TableCell>
              {plantMixes.map((pm) => (
                <TableCell key={pm.id} className="text-center text-sm">
                  {pm.plantPriceLabel}
                </TableCell>
              ))}
            </TableRow>

            {/* Cost row */}
            <TableRow className="text-muted-foreground">
              <TableCell className="sticky left-0 z-10 bg-card">
                <span className="text-sm">Material Cost</span>
              </TableCell>
              {plantMixes.map((pm) => (
                <TableCell key={pm.id} className="text-center text-sm">
                  {pm.materialCostLabel}
                </TableCell>
              ))}
            </TableRow>

            {/* Margin row */}
            <TableRow className="text-muted-foreground">
              <TableCell className="sticky left-0 z-10 bg-card">
                <span className="text-sm">Margin</span>
              </TableCell>
              {plantMixes.map((pm) => (
                <TableCell key={pm.id} className="text-center text-sm">
                  {pm.marginLabel ?? "\u2014"}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
