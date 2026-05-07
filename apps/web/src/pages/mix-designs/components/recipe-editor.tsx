import type { Material, PlantMixMaterial, PlantMixMaterialInput } from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const uomOptions = [
  { value: "lbs", label: "lbs" },
  { value: "oz", label: "oz" },
  { value: "tons", label: "tons" },
  { value: "bags", label: "bags" },
  { value: "fl_oz", label: "fl oz" },
  { value: "gal", label: "gal" },
];

/** Display order and human labels for material type groups. */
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

const typeBadgeVariant: Record<string, "info" | "secondary" | "warning" | "success" | "danger"> = {
  cement: "info",
  scm: "info",
  coarse_aggregate: "secondary",
  fine_aggregate: "secondary",
  water: "success",
  admixture: "warning",
  fiber: "danger",
  pigment: "danger",
};

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface RecipeLine {
  plantMaterialId: string;
  materialName: string;
  materialCode: string;
  materialType: string;
  quantityPerUnit: number;
  quantityUom: string;
  sortOrder: number;
  notes: string | null;
}

export interface RecipeEditorProps {
  plantMixId: string;
  plantId: string;
  plantName: string;
  mixCode: string;
  unitOfMeasure: string;
  materials: Material[];
  onSave: (plantMixId: string, items: PlantMixMaterialInput[]) => Promise<unknown>;
  onCancel: () => void;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function RecipeEditor({
  plantMixId,
  plantId,
  plantName,
  mixCode,
  unitOfMeasure,
  materials,
  onSave,
  onCancel,
}: RecipeEditorProps) {
  const [lines, setLines] = useState<RecipeLine[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  /* ---- Data queries ---- */
  const existingQuery = trpc.mix.plantMix.materials.list.useQuery(
    { plantMixId },
    { enabled: !!plantMixId },
  );

  const plantMaterialsQuery = trpc.material.plantMaterial.listByPlant.useQuery(
    { plantId },
    { enabled: !!plantId },
  );

  const materialMap = useMemo(
    () => new Map(materials.map((m) => [m.id, m])),
    [materials],
  );
  const plantMaterials = plantMaterialsQuery.data ?? [];
  const pmToMaterial = useMemo(
    () => new Map(plantMaterials.map((pm) => [pm.id, materialMap.get(pm.materialId)])),
    [plantMaterials, materialMap],
  );

  /* ---- Initialize lines from existing recipe ---- */
  useEffect(() => {
    if (isLoaded || !existingQuery.data || !plantMaterialsQuery.data) return;
    const existing: RecipeLine[] = existingQuery.data.map((item: PlantMixMaterial) => {
      const mat = pmToMaterial.get(item.plantMaterialId);
      return {
        plantMaterialId: item.plantMaterialId,
        materialName: mat?.name ?? "Unknown",
        materialCode: mat?.code ?? "???",
        materialType: mat?.materialType ?? "unknown",
        quantityPerUnit: item.quantityPerUnit,
        quantityUom: item.quantityUom,
        sortOrder: item.sortOrder,
        notes: item.notes,
      };
    });
    setLines(existing);
    setIsLoaded(true);
  }, [existingQuery.data, isLoaded, plantMaterialsQuery.data, pmToMaterial]);

  /* ---- Available (unused) plant materials ---- */
  const usedPmIds = new Set(lines.map((l) => l.plantMaterialId));
  const availablePms = plantMaterials.filter((pm) => !usedPmIds.has(pm.id));

  /* ---- Grouped lines by material type ---- */
  const groupedLines = useMemo(() => {
    const groups: { key: string; label: string; items: { line: RecipeLine; index: number }[] }[] = [];
    for (const group of typeGroupOrder) {
      const items = lines
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => line.materialType === group.key);
      if (items.length > 0) {
        groups.push({ key: group.key, label: group.label, items });
      }
    }
    // Catch any unknown types
    const knownTypes = new Set(typeGroupOrder.map((g) => g.key));
    const unknown = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => !knownTypes.has(line.materialType));
    if (unknown.length > 0) {
      groups.push({ key: "other", label: "Other", items: unknown });
    }
    return groups;
  }, [lines]);

  /* ---- Batch weight totals ---- */
  const totalsSummary = useMemo(() => {
    const totals = new Map<string, number>();
    for (const line of lines) {
      totals.set(line.quantityUom, (totals.get(line.quantityUom) ?? 0) + line.quantityPerUnit);
    }
    return Array.from(totals.entries())
      .filter(([, qty]) => qty > 0)
      .map(([uom, qty]) => {
        const label = uomOptions.find((o) => o.value === uom)?.label ?? uom;
        return `${qty.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${label}`;
      });
  }, [lines]);

  /* ---- Mutations ---- */
  function addLine(plantMaterialId: string) {
    const mat = pmToMaterial.get(plantMaterialId);
    if (!mat) return;
    setLines((prev) => [
      ...prev,
      {
        plantMaterialId,
        materialName: mat.name,
        materialCode: mat.code,
        materialType: mat.materialType,
        quantityPerUnit: 0,
        quantityUom: mat.batchUom || "lbs",
        sortOrder: prev.length,
        notes: null,
      },
    ]);
  }

  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  function updateLine(index: number, field: keyof RecipeLine, value: unknown) {
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, [field]: value } : line)),
    );
  }

  async function handleSave() {
    setIsSaving(true);
    try {
      const items: PlantMixMaterialInput[] = lines.map((line, i) => ({
        plantMaterialId: line.plantMaterialId,
        quantityPerUnit: line.quantityPerUnit,
        quantityUom: line.quantityUom,
        sortOrder: i,
        notes: line.notes,
      }));
      await onSave(plantMixId, items);
      toast.success("Recipe saved.");
      onCancel();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save recipe.");
    } finally {
      setIsSaving(false);
    }
  }

  const isDataLoading = existingQuery.isLoading || plantMaterialsQuery.isLoading;
  const loadError = existingQuery.error || plantMaterialsQuery.error;
  const uomLabel = unitOfMeasure === "yd" ? "yd\u00B3" : "ton";

  /* ---- Render ---- */
  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b px-6 py-4">
        <h2 className="text-lg font-semibold">Recipe Editor</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {plantName} &mdash; {mixCode} &middot; per {uomLabel}
        </p>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {isDataLoading ? (
          <p className="py-12 text-center text-sm text-muted-foreground">Loading recipe...</p>
        ) : loadError ? (
          <p className="py-12 text-center text-sm text-destructive">
            Failed to load recipe: {loadError.message}
          </p>
        ) : lines.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-sm font-medium">No materials yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add materials from this plant's inventory to build the batch recipe.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {groupedLines.map((group) => (
              <div key={group.key}>
                {/* Group header */}
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.label}
                </p>

                {/* Material cards */}
                <div className="space-y-2">
                  {group.items.map(({ line, index }) => (
                    <div
                      key={line.plantMaterialId}
                      className="rounded-lg border bg-card p-3"
                    >
                      {/* Top row: name + badge + remove */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium text-sm">{line.materialName}</span>
                            <Badge
                              variant={typeBadgeVariant[line.materialType] ?? "secondary"}
                              className="shrink-0 text-xs"
                            >
                              {line.materialType.replace(/_/g, " ")}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">{line.materialCode}</p>
                        </div>
                        <button
                          type="button"
                          className="shrink-0 rounded-sm p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => removeLine(index)}
                          title="Remove material"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Quantity row */}
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:items-center">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={line.quantityPerUnit}
                          onChange={(e) =>
                            updateLine(index, "quantityPerUnit", parseFloat(e.target.value) || 0)
                          }
                          className="h-8 w-full sm:w-28"
                          placeholder="0"
                        />
                        <Select
                          value={line.quantityUom}
                          onValueChange={(v) => updateLine(index, "quantityUom", v)}
                        >
                          <SelectTrigger className="h-8 w-full sm:w-20">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {uomOptions.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <span className="col-span-2 text-xs text-muted-foreground sm:col-span-1 sm:whitespace-nowrap">/ {uomLabel}</span>
                        <Input
                          value={line.notes ?? ""}
                          onChange={(e) => updateLine(index, "notes", e.target.value || null)}
                          placeholder="Notes"
                          className="col-span-2 h-8 min-w-0 sm:col-span-1 sm:flex-1"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add material button */}
        {!isDataLoading && availablePms.length > 0 && (
          <div className="mt-4">
            <Select onValueChange={addLine} value="">
              <SelectTrigger className="border-dashed">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Plus className="h-4 w-4" />
                  Add material
                </div>
              </SelectTrigger>
              <SelectContent>
                {availablePms.map((pm) => {
                  const mat = materialMap.get(pm.materialId);
                  return (
                    <SelectItem key={pm.id} value={pm.id}>
                      {mat
                        ? `${mat.name} (${mat.code}) — ${mat.materialType.replace(/_/g, " ")}`
                        : pm.id}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        )}

        {!isDataLoading && availablePms.length === 0 && plantMaterials.length === 0 && (
          <p className="mt-4 text-xs text-muted-foreground">
            No materials assigned to this plant yet. Assign materials on the Materials page first.
          </p>
        )}
      </div>

      {/* Sticky footer */}
      <div className="border-t bg-background px-6 py-4">
        {/* Totals */}
        {totalsSummary.length > 0 && (
          <div className="mb-3 rounded-md bg-muted/50 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Batch Total
            </p>
            <p className="mt-0.5 text-sm font-medium">
              {totalsSummary.join(" + ")}
              <span className="ml-1 text-muted-foreground">/ {uomLabel}</span>
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {lines.length} material{lines.length !== 1 ? "s" : ""}
            </p>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="ghost" onClick={onCancel} disabled={isSaving} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || isDataLoading || !!loadError} className="w-full sm:w-auto">
            {isSaving ? "Saving..." : "Save Recipe"}
          </Button>
        </div>
      </div>
    </div>
  );
}
