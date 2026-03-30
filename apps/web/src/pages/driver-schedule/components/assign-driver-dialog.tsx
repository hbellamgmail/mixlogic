import { useEffect, useState } from "react";
import type { DriverProfileViewModel } from "@dcop/types";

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

interface AssignDriverDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  driver: DriverProfileViewModel | null;
  date: string;
  plants: { id: string; name: string }[];
  startTimeOptions: { value: string; label: string }[];
  isPending?: boolean;
  onAssign: (driverId: string, plantId: string, startTime: string) => Promise<unknown>;
}

export function AssignDriverDialog({
  open,
  onOpenChange,
  driver,
  date,
  plants,
  startTimeOptions,
  isPending,
  onAssign,
}: AssignDriverDialogProps) {
  const [plantId, setPlantId] = useState("");
  const [startTime, setStartTime] = useState("");

  useEffect(() => {
    if (!open || !driver) return;
    setPlantId(driver.homePlantId);
    setStartTime(driver.defaultStartTime);
  }, [driver, open]);

  const handleSubmit = async () => {
    if (!driver || !plantId || !startTime) return;
    await onAssign(driver.id, plantId, startTime);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Driver</DialogTitle>
          <DialogDescription>
            Place {driver?.name ?? "this driver"} on {date}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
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
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={isPending || !driver || !plantId || !startTime} onClick={handleSubmit}>
            {isPending ? "Assigning..." : "Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
