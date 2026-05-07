import type { MixCreateInput, PlantMixConfigViewModel, PlantMixCreateInput, PlantMixUpdateInput } from "@dcop/types";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import { MetricCardGrid } from "@/components/metric-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMixDetail } from "@/hooks/use-mix-detail";
import { MixForm } from "./components/mix-form";
import { PlantMixForm } from "./components/plant-mix-form";
import { RecipeCompare } from "./components/recipe-compare";
import { RecipeEditor } from "./components/recipe-editor";

const businessLineLabels: Record<string, string> = {
  ready_mix: "Ready Mix",
  asphalt: "Asphalt",
};

const specTypeLabels: Record<string, string> = {
  performance: "Performance",
  dot: "DOT",
  proprietary: "Proprietary",
};

export function MixDetailPage() {
  const { id } = useParams();
  const mixId = id ?? "";
  const { can } = useAuth();
  const canWrite = can("mix_designs", "write");
  const canDelete = can("mix_designs", "delete");

  const {
    mix,
    plantMixes,
    recipeComparison,
    unassignedPlants,
    materials,
    isLoading,
    error,
    updateMix,
    createPlantMix,
    updatePlantMix,
    deletePlantMix,
    replaceRecipe,
  } = useMixDetail(mixId);

  // Dialog state
  const [editMixOpen, setEditMixOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [editingPlantMix, setEditingPlantMix] = useState<PlantMixConfigViewModel | null>(null);
  const [removingPlantMix, setRemovingPlantMix] = useState<PlantMixConfigViewModel | null>(null);
  const [recipeTarget, setRecipeTarget] = useState<PlantMixConfigViewModel | null>(null);

  // Submission guards
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  /* ---- Handlers ---- */
  async function handleUpdateMix(values: MixCreateInput) {
    setIsSaving(true);
    try {
      await updateMix(values);
      setEditMixOpen(false);
      toast.success("Mix design updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update mix.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAssign(values: PlantMixCreateInput) {
    setIsSaving(true);
    try {
      await createPlantMix(values);
      setAssignOpen(false);
      toast.success("Mix assigned to plant.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to assign mix.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdatePlantMix(values: PlantMixUpdateInput) {
    if (!editingPlantMix) return;
    setIsSaving(true);
    try {
      await updatePlantMix(editingPlantMix.id, values);
      setEditingPlantMix(null);
      toast.success("Plant recipe updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update plant recipe.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmRemove() {
    if (!removingPlantMix) return;
    setIsRemoving(true);
    try {
      await deletePlantMix(removingPlantMix.id);
      setRemovingPlantMix(null);
      toast.success("Plant recipe removed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove plant recipe.");
    } finally {
      setIsRemoving(false);
    }
  }

  /* ---- Loading / Error / Not Found ---- */
  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading mix design...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load mix design: {error.message}
        </p>
      </AppShell>
    );
  }

  if (!mix) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-lg font-medium">Mix design not found</p>
          <Link to="/mix-designs" className="text-sm underline">Back to Mix Designs</Link>
        </div>
      </AppShell>
    );
  }

  const isConcrete = mix.businessLine === "ready_mix";
  const specs = mix.specs;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back link + header */}
        <div>
          <Link to="/mix-designs" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Back to Mix Designs
          </Link>

          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                {mix.name} <span className="text-muted-foreground">({mix.code})</span>
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant="info">{businessLineLabels[mix.businessLine] ?? mix.businessLine}</Badge>
                <Badge variant="secondary">{specTypeLabels[mix.specType] ?? mix.specType}</Badge>
                <Badge variant={mix.status === "active" ? "success" : mix.status === "inactive" ? "secondary" : "danger"}>
                  {mix.status === "active" ? "Active" : mix.status === "inactive" ? "Inactive" : "Discontinued"}
                </Badge>
                <span>{mix.unitOfMeasure === "yd" ? "yd\u00B3" : "ton"}</span>
              </div>
            </div>
            {canWrite && (
              <Button variant="outline" size="sm" onClick={() => setEditMixOpen(true)}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Button>
            )}
          </div>
        </div>

        {/* Metrics */}
        <MetricCardGrid
          items={[
            { label: "Plants", value: plantMixes.length },
            { label: "Available", value: plantMixes.filter((pm) => pm.available).length },
            { label: "DOT Approved", value: plantMixes.filter((pm) => pm.dotApproved).length },
            { label: "With Price", value: plantMixes.filter((pm) => pm.plantPricePerUnit != null).length },
          ]}
        />

        {/* Tabs */}
        <Tabs defaultValue="details">
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="recipes">
              Plant Recipes ({plantMixes.length})
            </TabsTrigger>
            <TabsTrigger value="compare" disabled={plantMixes.length < 2}>
              Compare
            </TabsTrigger>
          </TabsList>

          {/* Details tab */}
          <TabsContent value="details">
            <div className="space-y-4">
              {/* Identity */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identity</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Code" value={mix.code} />
                  <DetailField label="Name" value={mix.name} />
                  <DetailField label="External ID" value={mix.externalId ?? ""} />
                  <DetailField label="Business Line" value={businessLineLabels[mix.businessLine] ?? mix.businessLine} />
                  <DetailField label="Spec Type" value={specTypeLabels[mix.specType] ?? mix.specType} />
                  <DetailField label="Status" value={mix.status === "active" ? "Active" : mix.status === "inactive" ? "Inactive" : "Discontinued"} />
                </div>
              </Card>

              {/* Specifications */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Specifications</p>
                {isConcrete && "psiRating" in specs ? (
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                    <DetailField label="PSI Rating" value={String(specs.psiRating)} />
                    <DetailField label="Slump" value={`${specs.slumpIn}"`} />
                    <DetailField label="Max Agg Size" value={`${specs.maxAggSizeIn}"`} />
                    <DetailField label="Air Entrained" value={specs.airEntrained ? "Yes" : "No"} />
                    <DetailField label="Cement Type" value={specs.cementType ?? "\u2014"} />
                    <DetailField label="Max Drum Time" value={`${specs.maxDrumTimeMin} min`} />
                  </div>
                ) : "binderGrade" in specs ? (
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                    <DetailField label="Binder Grade" value={specs.binderGrade} />
                    <DetailField label="Binder Content" value={`${specs.binderContentPct}%`} />
                    <DetailField label="Target Air Void" value={`${specs.targetAirVoidPct}%`} />
                    <DetailField label="VMA" value={`${specs.vmaPct}%`} />
                    <DetailField label="Aggregate Gradation" value={specs.aggGradation} />
                    <DetailField label="Min Placement Temp" value={`${specs.minPlacementTempF}°F`} />
                  </div>
                ) : null}
              </Card>

              {/* Classification */}
              <Card className="p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Classification & Pricing</p>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                  <DetailField label="Category" value={mix.category ?? "\u2014"} />
                  <DetailField label="DOT Spec" value={mix.dotSpec ?? "\u2014"} />
                  <DetailField
                    label="List Price"
                    value={mix.listPricePerUnit != null ? `$${mix.listPricePerUnit.toFixed(2)}/${mix.unitOfMeasure}` : "\u2014"}
                  />
                  <DetailField label="Unit of Measure" value={mix.unitOfMeasure === "yd" ? "yd\u00B3" : "ton"} />
                </div>
                {mix.tags.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Tags</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {mix.tags.map((tag) => (
                        <Badge key={tag} variant="secondary">{tag}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                {mix.specialInstructions && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Special Instructions</p>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{mix.specialInstructions}</p>
                  </div>
                )}
              </Card>
            </div>
          </TabsContent>

          {/* Plant Recipes tab */}
          <TabsContent value="recipes">
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {plantMixes.length === 0
                    ? "No plants produce this mix yet."
                    : `${plantMixes.length} plant${plantMixes.length !== 1 ? "s" : ""} produce this mix.`}
                </p>
                {canWrite && (
                  <Button size="sm" onClick={() => setAssignOpen(true)} disabled={unassignedPlants.length === 0}>
                    <Plus className="mr-2 h-4 w-4" />
                    Assign to Plant
                  </Button>
                )}
              </div>

              {/* Plant recipes table */}
              {plantMixes.length > 0 && (
                <div className="overflow-x-auto rounded-lg border bg-card">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Plant</TableHead>
                        <TableHead>Plant Code</TableHead>
                        <TableHead className="hidden sm:table-cell whitespace-nowrap">Price/{mix.unitOfMeasure}</TableHead>
                        <TableHead className="hidden sm:table-cell whitespace-nowrap">Cost/{mix.unitOfMeasure}</TableHead>
                        <TableHead className="hidden lg:table-cell">Margin</TableHead>
                        <TableHead className="hidden lg:table-cell">DOT</TableHead>
                        <TableHead>Available</TableHead>
                        <TableHead className="w-12" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {plantMixes.map((pm) => (
                        <TableRow key={pm.id}>
                          <TableCell>
                            <div className="font-medium">{pm.plantName}</div>
                            <div className="text-xs text-muted-foreground sm:hidden">
                              {pm.plantPriceLabel} · {pm.dotStatusLabel}
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{pm.plantMixCode}</TableCell>
                          <TableCell className="hidden sm:table-cell">{pm.plantPriceLabel}</TableCell>
                          <TableCell className="hidden sm:table-cell">{pm.materialCostLabel}</TableCell>
                          <TableCell className="hidden lg:table-cell text-muted-foreground">
                            {pm.marginLabel ?? "\u2014"}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            <Badge variant={pm.dotApproved ? "success" : "secondary"}>
                              {pm.dotStatusLabel}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {pm.available ? (
                              <Badge variant="success">
                                {pm.seasonal ? pm.seasonLabel ?? "Seasonal" : "Yes"}
                              </Badge>
                            ) : (
                              <Badge variant="secondary">No</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {canWrite && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="relative h-8 w-8"
                                  title="Edit recipe"
                                  onClick={() => setRecipeTarget(pm)}
                                >
                                  <BookOpen className="h-4 w-4" />
                                  {pm.materialCount > 0 && (
                                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-fit items-center justify-center rounded-full bg-primary px-1 text-xs font-bold leading-none text-primary-foreground">
                                      {pm.materialCount}
                                    </span>
                                  )}
                                </Button>
                              )}
                              {(canWrite || canDelete) && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    {canWrite && (
                                      <DropdownMenuItem onClick={() => setEditingPlantMix(pm)}>
                                        <Pencil className="mr-2 h-4 w-4" />
                                        Edit
                                      </DropdownMenuItem>
                                    )}
                                    {canDelete && (
                                      <DropdownMenuItem
                                        className="text-destructive focus:text-destructive"
                                        onClick={() => setRemovingPlantMix(pm)}
                                      >
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        Remove
                                      </DropdownMenuItem>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Unassigned plants hint */}
              {unassignedPlants.length > 0 && plantMixes.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Not assigned to: {unassignedPlants.map((p) => p.name).join(", ")}
                </p>
              )}
            </div>
          </TabsContent>

          {/* Compare tab */}
          <TabsContent value="compare">
            <RecipeCompare
              plantMixes={plantMixes}
              plantRecipes={recipeComparison?.plantRecipes ?? []}
              unitOfMeasure={mix.unitOfMeasure}
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Mix sheet */}
      <Sheet open={canWrite && editMixOpen} onOpenChange={setEditMixOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Mix Design</SheetTitle>
            <SheetDescription>Update mix design details.</SheetDescription>
          </SheetHeader>
          {mix && (
            <MixForm
              key={mix.id}
              mix={{
                id: mix.id,
                code: mix.code,
                name: mix.name,
                externalId: mix.externalId,
                businessLine: mix.businessLine,
                businessLineLabel: businessLineLabels[mix.businessLine] ?? mix.businessLine,
                status: mix.status,
                statusTone: mix.status === "active" ? "success" : "neutral",
                specs: mix.specs,
                specType: mix.specType,
                specTypeLabel: specTypeLabels[mix.specType] ?? mix.specType,
                specsLabel: "",
                dotSpec: mix.dotSpec,
                category: mix.category,
                tags: mix.tags,
                specialInstructions: mix.specialInstructions,
                listPricePerUnit: mix.listPricePerUnit,
                priceLabel: null,
                unitOfMeasure: mix.unitOfMeasure,
                sortOrder: mix.sortOrder,
                lastUpdateLabel: "",
              }}
              onSubmit={handleUpdateMix}
              onCancel={() => setEditMixOpen(false)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Assign to Plant sheet */}
      <Sheet open={canWrite && assignOpen} onOpenChange={setAssignOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Assign to Plant</SheetTitle>
            <SheetDescription>
              Assign <strong>{mix.name}</strong> to a plant with pricing, availability, and DOT status.
            </SheetDescription>
          </SheetHeader>
          <PlantMixForm
            mixId={mixId}
            mixCode={mix.code}
            unitOfMeasure={mix.unitOfMeasure}
            availablePlants={unassignedPlants}
            onSubmit={(values) => handleAssign(values as PlantMixCreateInput)}
            onCancel={() => setAssignOpen(false)}
            isSubmitting={isSaving}
          />
        </SheetContent>
      </Sheet>

      {/* Edit Plant Recipe sheet */}
      <Sheet open={canWrite && !!editingPlantMix} onOpenChange={(open) => { if (!open) setEditingPlantMix(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Plant Recipe</SheetTitle>
            <SheetDescription>
              Update {mix.name} at {editingPlantMix?.plantName}.
            </SheetDescription>
          </SheetHeader>
          {editingPlantMix && (
            <PlantMixForm
              key={editingPlantMix.id}
              plantMix={editingPlantMix}
              mixId={mixId}
              unitOfMeasure={mix.unitOfMeasure}
              availablePlants={[]}
              onSubmit={(values) => handleUpdatePlantMix(values as PlantMixUpdateInput)}
              onCancel={() => setEditingPlantMix(null)}
              isSubmitting={isSaving}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Recipe Editor slide-over */}
      <Sheet open={canWrite && !!recipeTarget} onOpenChange={(open) => { if (!open) setRecipeTarget(null); }}>
        <SheetContent side="right" className="w-full max-w-md sm:max-w-lg">
          {recipeTarget && (
            <RecipeEditor
              key={recipeTarget.id}
              plantMixId={recipeTarget.id}
              plantId={recipeTarget.plantId}
              plantName={recipeTarget.plantName}
              mixCode={mix.code}
              unitOfMeasure={mix.unitOfMeasure}
              materials={materials}
              onSave={replaceRecipe}
              onCancel={() => setRecipeTarget(null)}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Remove Plant Recipe confirmation */}
      <Dialog open={canDelete && !!removingPlantMix} onOpenChange={(open) => { if (!open) setRemovingPlantMix(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove from Plant</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove <strong>{mix.name}</strong> from <strong>{removingPlantMix?.plantName}</strong>? The plant recipe and all BOM materials will be deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRemovingPlantMix(null)} disabled={isRemoving}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmRemove} disabled={isRemoving}>
              {isRemoving ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

/* ---- Helper ---- */
function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}
