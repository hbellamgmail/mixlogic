import { useState } from "react";
import type { DriverAssignmentViewModel } from "@dcop/types";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateLabel } from "@/lib/date-utils";

interface CopyDayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceDate: string;
  dayAssignments: DriverAssignmentViewModel[];
  onCopy: (input: { assignments: Array<{
    workerId: string;
    date: string;
    isOff: boolean;
    offReason?: "pto" | "sick" | "personal" | "rest_day" | "bereavement" | "jury_duty" | "union_leave" | null;
    startTime?: string | null;
    deadheadPlantId?: string | null;
    assignedPlantId?: string | null;
    status: "scheduled";
    source: "manual";
  }> }) => Promise<unknown>;
  isCopying: boolean;
  onNavigate: (date: string) => void;
}

export function CopyDayDialog({ open, onOpenChange, sourceDate, dayAssignments, onCopy, isCopying, onNavigate }: CopyDayDialogProps) {
  const [targetDate, setTargetDate] = useState("");

  const sourceLabel = formatDateLabel(sourceDate);
  const assignmentCount = dayAssignments.length;

  const handleCopy = async () => {
    if (!targetDate || assignmentCount === 0) return;

    const assignments = dayAssignments.map((a) => ({
      workerId: a.driverId,
      date: targetDate,
      isOff: a.isOff,
      offReason: (a.offReason as "pto" | "sick" | "personal" | "rest_day" | "bereavement" | "jury_duty" | "union_leave" | null) ?? null,
      startTime: a.startTime,
      deadheadPlantId: a.deadheadPlantId || null,
      assignedPlantId: a.assignedPlantId || null,
      status: "scheduled" as const,
      source: "manual" as const,
    }));

    await onCopy({ assignments });
    onOpenChange(false);
    onNavigate(targetDate);
    setTargetDate("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Copy Day</DialogTitle>
          <DialogDescription>
            Copy all {assignmentCount} assignment(s) from {sourceLabel.dayLabel} {sourceLabel.dateLabel} to another date.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Target Date</Label>
            <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </div>

          {targetDate === sourceDate && (
            <p className="text-xs text-warning">Target date is the same as source date.</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={isCopying || !targetDate || assignmentCount === 0 || targetDate === sourceDate}
            onClick={handleCopy}
          >
            {isCopying ? "Copying..." : "Copy"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
