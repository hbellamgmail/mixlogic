import { useEffect, useState } from "react";
import type { DriverAssignmentViewModel, DriverProfileViewModel } from "@dcop/types";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

type WeeklyAssignmentMode = "working" | "off";

interface WeeklyAssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  driver: DriverProfileViewModel | null;
  date: string;
  assignment?: DriverAssignmentViewModel;
  plants: { id: string; name: string }[];
  startTimeOptions: { value: string; label: string }[];
  offReasonOptions: { value: string; label: string }[];
  isPending?: boolean;
  isClearing?: boolean;
  onSaveWorking: (input: { driverId: string; assignmentId?: string; date: string; plantId: string; startTime: string }) => Promise<unknown>;
  onSaveOff: (input: { driverId: string; assignmentId?: string; date: string; offReason: string }) => Promise<unknown>;
  onClear?: (assignmentId: string) => Promise<unknown>;
}

export function WeeklyAssignmentDialog({
  open,
  onOpenChange,
  driver,
  date,
  assignment,
  plants,
  startTimeOptions,
  offReasonOptions,
  isPending,
  isClearing,
  onSaveWorking,
  onSaveOff,
  onClear,
}: WeeklyAssignmentDialogProps) {
  const [mode, setMode] = useState<WeeklyAssignmentMode>("working");
  const [plantId, setPlantId] = useState("");
  const [startTime, setStartTime] = useState("");
  const [offReason, setOffReason] = useState("rest_day");

  useEffect(() => {
    if (!open || !driver) return;
    setMode(assignment?.isOff ? "off" : "working");
    setPlantId(assignment?.assignedPlantId ?? driver.homePlantId);
    setStartTime(assignment?.startTime ?? driver.defaultStartTime);
    setOffReason(assignment?.offReason ?? "rest_day");
  }, [assignment, driver, open]);

  const handleSave = async () => {
    if (!driver) return;
    if (mode === "working") {
      if (!plantId || !startTime) return;
      await onSaveWorking({
        driverId: driver.id,
        assignmentId: assignment?.id,
        date,
        plantId,
        startTime,
      });
    } else {
      await onSaveOff({
        driverId: driver.id,
        assignmentId: assignment?.id,
        date,
        offReason,
      });
    }
    onOpenChange(false);
  };

  const handleClear = async () => {
    if (!assignment?.id || !onClear) return;
    await onClear(assignment.id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Weekly Assignment</DialogTitle>
          <DialogDescription>
            Update the plan for {driver?.name ?? "this driver"} on {date}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Status</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={mode === "working" ? "secondary" : "outline"}
                onClick={() => setMode("working")}
              >
                Working
              </Button>
              <Button
                type="button"
                variant={mode === "off" ? "secondary" : "outline"}
                onClick={() => setMode("off")}
              >
                Off
              </Button>
            </div>
          </div>

          {mode === "working" ? (
            <>
              <div className="space-y-2">
                <Label>Plant</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  value={plantId}
                  onChange={(event) => setPlantId(event.target.value)}
                >
                  <option value="">Select a plant...</option>
                  {plants.map((plant) => (
                    <option key={plant.id} value={plant.id}>{plant.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label>Start Time</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                >
                  <option value="">Select a start time...</option>
                  {startTimeOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <Label>Off Reason</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                value={offReason}
                onChange={(event) => setOffReason(event.target.value)}
              >
                {offReasonOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <DialogFooter className="sm:justify-between">
          <div>
            {assignment?.id && onClear && (
              <Button
                variant="outline"
                disabled={isPending || isClearing}
                onClick={handleClear}
              >
                {isClearing ? "Clearing..." : "Clear"}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button
              disabled={isPending || !driver || (mode === "working" && (!plantId || !startTime))}
              onClick={handleSave}
            >
              {isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
