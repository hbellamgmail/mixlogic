import { useEffect, useMemo, useState } from "react";
import type { DemandTemplateCreateInput } from "@dcop/types";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type DemandGridState = Record<string, Record<number, string>>;

function createEmptyGrid(plants: { id: string }[]): DemandGridState {
  return Object.fromEntries(
    plants.map((plant) => [
      plant.id,
      Object.fromEntries(Array.from({ length: 7 }, (_, index) => [index, "0"])),
    ]),
  );
}

interface DemandTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plants: { id: string; name: string }[];
  templateId?: string;
  onSubmit: (data: DemandTemplateCreateInput) => Promise<void>;
  isPending: boolean;
}

export function DemandTemplateDialog({
  open,
  onOpenChange,
  plants,
  templateId,
  onSubmit,
  isPending,
}: DemandTemplateDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [effectiveStart, setEffectiveStart] = useState("");
  const [effectiveEnd, setEffectiveEnd] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [grid, setGrid] = useState<DemandGridState>(() => createEmptyGrid(plants));

  const templateQuery = trpc.schedule.getDemandTemplate.useQuery(
    { templateId: templateId ?? "" },
    { enabled: !!templateId && open },
  );

  useEffect(() => {
    setGrid(createEmptyGrid(plants));
  }, [plants]);

  useEffect(() => {
    if (!templateQuery.data || !templateId) return;
    const template = templateQuery.data;
    const nextGrid = createEmptyGrid(plants);
    for (const day of template.days) {
      if (nextGrid[day.plantId]) {
        nextGrid[day.plantId][day.dayOfWeek] = String(day.workersNeeded);
      }
    }
    setName(template.name);
    setDescription(template.description ?? "");
    setEffectiveStart(template.effectiveStart);
    setEffectiveEnd(template.effectiveEnd ?? "");
    setIsActive(template.isActive);
    setGrid(nextGrid);
  }, [plants, templateId, templateQuery.data]);

  useEffect(() => {
    if (open && !templateId) {
      setName("");
      setDescription("");
      setEffectiveStart("");
      setEffectiveEnd("");
      setIsActive(true);
      setGrid(createEmptyGrid(plants));
    }
  }, [open, plants, templateId]);

  const activeDayCount = useMemo(() => {
    let count = 0;
    for (const plantId of Object.keys(grid)) {
      for (const value of Object.values(grid[plantId])) {
        if ((Number(value) || 0) > 0) count += 1;
      }
    }
    return count;
  }, [grid]);

  const updateCell = (plantId: string, dayOfWeek: number, value: string) => {
    setGrid((prev) => ({
      ...prev,
      [plantId]: {
        ...prev[plantId],
        [dayOfWeek]: value,
      },
    }));
  };

  const handleSubmit = async () => {
    const days = plants.flatMap((plant) =>
      Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        plantId: plant.id,
        workersNeeded: Number(grid[plant.id]?.[dayOfWeek] ?? 0),
      })).filter((day) => day.workersNeeded > 0),
    );

    if (!name || !effectiveStart || days.length === 0) return;

    await onSubmit({
      name,
      description: description || null,
      workerType: "driver",
      effectiveStart,
      effectiveEnd: effectiveEnd || null,
      isActive,
      days,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{templateId ? "Edit Demand Template" : "Create Demand Template"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Standard Week Demand" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional planner notes" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Effective Start</Label>
              <Input type="date" value={effectiveStart} onChange={(event) => setEffectiveStart(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Effective End (optional)</Label>
              <Input type="date" value={effectiveEnd} onChange={(event) => setEffectiveEnd(event.target.value)} />
            </div>
          </div>

          <div className="flex items-end gap-2 pb-1">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            <Label>Active</Label>
          </div>

          <div className="space-y-2">
            <Label>Recurring Demand Pattern</Label>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-2 py-2 font-medium">Plant</th>
                    {DAY_NAMES.map((day) => (
                      <th key={day} className="px-2 py-2 text-center font-medium">{day.slice(0, 3)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {plants.map((plant) => (
                    <tr key={plant.id}>
                      <td className="px-2 py-2 text-xs font-medium">{plant.name}</td>
                      {Array.from({ length: 7 }, (_, dayOfWeek) => (
                        <td key={dayOfWeek} className="px-2 py-2">
                          <Input
                            type="number"
                            min={0}
                            className="h-8 w-16 text-center text-xs"
                            value={grid[plant.id]?.[dayOfWeek] ?? "0"}
                            onChange={(event) => updateCell(plant.id, dayOfWeek, event.target.value)}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={isPending || !name || !effectiveStart || activeDayCount === 0}
            onClick={handleSubmit}
          >
            {isPending ? "Saving..." : templateId ? "Update" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
