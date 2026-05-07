import type { OrderDetailViewModel, LoadPlanResult } from "@dcop/types";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

interface QueueAllDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderDetailViewModel;
  loadPlan: LoadPlanResult;
  onSubmit: (loads: {
    loadNumber: number;
    totalLoads: number;
    primaryOrderLineId?: string;
    quantityYd: number;
    scheduledTime: Date;
  }[]) => Promise<void>;
}

export function QueueAllDialog({
  open,
  onOpenChange,
  order,
  loadPlan,
  onSubmit,
}: QueueAllDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const remainingLoads = loadPlan.loads.filter((l) => l.status === "planned");
  const primaryLines = order.lines.filter((line) => line.lineType === "primary" && line.status !== "cancelled");
  const includedLines = order.lines.filter((line) => line.status !== "cancelled" && line.lineType !== "primary");

  async function handleSubmit() {
    setSubmitting(true);
    try {
      await onSubmit(
        remainingLoads.map((load) => ({
          loadNumber: load.loadNumber,
          totalLoads: load.totalLoads,
          primaryOrderLineId: load.primaryOrderLineId ?? undefined,
          quantityYd: load.quantityYd,
          scheduledTime: load.plannedArriveTime,
        })),
      );
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Queue All Remaining Loads</DialogTitle>
          <DialogDescription>
            Queue {remainingLoads.length} load{remainingLoads.length !== 1 ? "s" : ""} for
            order {order.orderNumber}. Tickets will be created as &ldquo;Scheduled&rdquo; without
            a truck or driver — assign them from the Dispatch Board.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-md border p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Mixes</span>
            <span className="max-w-56 truncate font-medium">
              {primaryLines.map((line) => line.productLabel).join(", ") || order.primaryMixName || "Pending"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Loads to queue</span>
            <span className="font-medium">{remainingLoads.length}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total quantity</span>
            <span className="font-medium">
              {remainingLoads.reduce((sum, l) => sum + l.quantityYd, 0)} {order.quantityUnit}
            </span>
          </div>
          {includedLines.length > 0 && (
            <div className="mt-2 border-t pt-2">
              <span className="text-muted-foreground">Included</span>
              <div className="mt-1 space-y-1">
                {includedLines.map((line) => (
                  <div key={line.id} className="flex justify-between gap-3">
                    <span className="truncate">{line.productLabel}</span>
                    <span className="shrink-0 text-muted-foreground">{line.lineType}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={submitting || remainingLoads.length === 0}>
            {submitting ? "Queuing..." : `Queue ${remainingLoads.length} Loads`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
