import { useEffect, useState } from "react";
import type { ShiftTemplateCreateInput, ShiftTemplateDayInput } from "@dcop/types";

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
import { START_TIME_OPTIONS } from "@/hooks/use-schedule";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const WORKER_TYPES = [
  { value: "driver", label: "Driver" },
];

interface DayRow {
  enabled: boolean;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  deadheadPlantId: string;
  assignedPlantId: string;
}

function createEmptyDays(): DayRow[] {
  return Array.from({ length: 7 }, (_, i) => ({
    enabled: i >= 1 && i <= 5, // Mon-Fri on by default
    dayOfWeek: i,
    startTime: "05:00",
    endTime: "",
    deadheadPlantId: "",
    assignedPlantId: "",
  }));
}

interface ShiftTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plants: { id: string; name: string }[];
  templateId?: string;
  onSubmit: (data: ShiftTemplateCreateInput) => Promise<void>;
  isPending: boolean;
}

export function ShiftTemplateDialog({ open, onOpenChange, plants, templateId, onSubmit, isPending }: ShiftTemplateDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [workerType, setWorkerType] = useState("driver");
  const [plantId, setPlantId] = useState("");
  const [workerIds, setWorkerIds] = useState<string[]>([]);
  const [effectiveStart, setEffectiveStart] = useState("");
  const [effectiveEnd, setEffectiveEnd] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [days, setDays] = useState<DayRow[]>(createEmptyDays);
  const workersQuery = trpc.worker.list.useQuery(undefined, { enabled: open });
  const rosterDrivers = (workersQuery.data ?? []).filter((worker) => worker.workerType === "driver" && worker.status === "active");

  // Load existing template for edit mode
  const templateQuery = trpc.schedule.getTemplate.useQuery(
    { templateId: templateId ?? "" },
    { enabled: !!templateId && open },
  );

  useEffect(() => {
    if (templateQuery.data && templateId) {
      const t = templateQuery.data;
      setName(t.name);
      setDescription(t.description ?? "");
      setWorkerType(t.workerType);
      setPlantId(t.plantId ?? "");
      setWorkerIds(t.workerIds);
      setEffectiveStart(t.effectiveStart);
      setEffectiveEnd(t.effectiveEnd ?? "");
      setIsActive(t.isActive);

      const newDays = createEmptyDays();
      for (const d of t.days) {
        newDays[d.dayOfWeek] = {
          enabled: true,
          dayOfWeek: d.dayOfWeek,
          startTime: d.startTime,
          endTime: d.endTime ?? "",
          deadheadPlantId: d.deadheadPlantId ?? "",
          assignedPlantId: d.assignedPlantId ?? "",
        };
      }
      setDays(newDays);
    }
  }, [templateQuery.data, templateId]);

  // Reset form when opening for create
  useEffect(() => {
    if (open && !templateId) {
      setName("");
      setDescription("");
      setWorkerType("driver");
      setPlantId("");
      setWorkerIds([]);
      setEffectiveStart("");
      setEffectiveEnd("");
      setIsActive(true);
      setDays(createEmptyDays());
    }
  }, [open, templateId]);

  const updateDay = (index: number, updates: Partial<DayRow>) => {
    setDays((prev) => prev.map((d, i) => (i === index ? { ...d, ...updates } : d)));
  };

  const toggleWorker = (workerId: string, checked: boolean) => {
    setWorkerIds((prev) =>
      checked ? Array.from(new Set([...prev, workerId])) : prev.filter((id) => id !== workerId),
    );
  };

  const enabledDays = days.filter((d) => d.enabled);

  const handleSubmit = async () => {
    if (!name || !effectiveStart || enabledDays.length === 0 || workerIds.length === 0) return;

    const templateDays: ShiftTemplateDayInput[] = enabledDays.map((d) => ({
      dayOfWeek: d.dayOfWeek,
      startTime: d.startTime,
      endTime: d.endTime || null,
      deadheadPlantId: d.deadheadPlantId || null,
      assignedPlantId: d.assignedPlantId || null,
    }));

    await onSubmit({
      name,
      description: description || null,
      workerType: workerType as ShiftTemplateCreateInput["workerType"],
      plantId: plantId || null,
      workerIds,
      effectiveStart,
      effectiveEnd: effectiveEnd || null,
      isActive,
      days: templateDays,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{templateId ? "Edit Roster Template" : "Create Roster Template"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Basic fields */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. North Weekday Roster" />
            </div>
            <div className="space-y-2">
              <Label>Worker Type</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                value={workerType}
                onChange={(e) => setWorkerType(e.target.value)}
              >
                {WORKER_TYPES.map((wt) => (
                  <option key={wt.value} value={wt.value}>{wt.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional notes for planners" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Default Plant (optional)</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                value={plantId}
                onChange={(e) => setPlantId(e.target.value)}
              >
                <option value="">All plants</option>
                {plants.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end gap-2 pb-1">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              <Label>Active</Label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Effective Start</Label>
              <Input type="date" value={effectiveStart} onChange={(e) => setEffectiveStart(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Effective End (optional)</Label>
              <Input type="date" value={effectiveEnd} onChange={(e) => setEffectiveEnd(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Roster Drivers</Label>
            <div className="max-h-48 space-y-2 overflow-y-auto rounded-md border p-3">
              {rosterDrivers.map((worker) => (
                <label key={worker.id} className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    {worker.firstName} {worker.lastName}
                    <span className="ml-2 text-xs text-muted-foreground">
                      {plants.find((plant) => plant.id === worker.homePlantId)?.name ?? "Unknown plant"}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={workerIds.includes(worker.id)}
                    onChange={(event) => toggleWorker(worker.id, event.target.checked)}
                  />
                </label>
              ))}
              {rosterDrivers.length === 0 && (
                <p className="text-xs text-muted-foreground">No active drivers available.</p>
              )}
            </div>
          </div>

          {/* Day-of-week editor */}
          <div className="space-y-2">
            <Label>Weekly Pattern</Label>
            <div className="rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="w-8 px-2 py-1" />
                    <th className="px-2 py-1">Day</th>
                    <th className="px-2 py-1">Start</th>
                    <th className="px-2 py-1">End</th>
                    <th className="px-2 py-1">Deadhead</th>
                    <th className="px-2 py-1">Assigned</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {days.map((day, i) => (
                    <tr key={day.dayOfWeek} className={day.enabled ? "" : "opacity-50"}>
                      <td className="px-2 py-1">
                        <input
                          type="checkbox"
                          checked={day.enabled}
                          onChange={(e) => updateDay(i, { enabled: e.target.checked })}
                        />
                      </td>
                      <td className="px-2 py-1 text-xs font-medium">{DAY_NAMES[day.dayOfWeek]}</td>
                      <td className="px-2 py-1">
                        <select
                          className="h-7 w-full rounded border bg-transparent px-1 text-xs"
                          value={day.startTime}
                          disabled={!day.enabled}
                          onChange={(e) => updateDay(i, { startTime: e.target.value })}
                        >
                          {START_TIME_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-1">
                        <select
                          className="h-7 w-full rounded border bg-transparent px-1 text-xs"
                          value={day.endTime}
                          disabled={!day.enabled}
                          onChange={(e) => updateDay(i, { endTime: e.target.value })}
                        >
                          <option value="">—</option>
                          {START_TIME_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-1">
                        <select
                          className="h-7 w-full rounded border bg-transparent px-1 text-xs"
                          value={day.deadheadPlantId}
                          disabled={!day.enabled}
                          onChange={(e) => updateDay(i, { deadheadPlantId: e.target.value })}
                        >
                          <option value="">—</option>
                          {plants.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-1">
                        <select
                          className="h-7 w-full rounded border bg-transparent px-1 text-xs"
                          value={day.assignedPlantId}
                          disabled={!day.enabled}
                          onChange={(e) => updateDay(i, { assignedPlantId: e.target.value })}
                        >
                          <option value="">—</option>
                          {plants.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </td>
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
            disabled={isPending || !name || !effectiveStart || enabledDays.length === 0 || workerIds.length === 0}
            onClick={handleSubmit}
          >
            {isPending ? "Saving..." : templateId ? "Update" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
