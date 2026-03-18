import type { OrderDetailViewModel, LoadPlanResult, Plant, Truck, Worker, TicketCreateInput } from "@dcop/types";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

interface DispatchAllDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderDetailViewModel;
  loadPlan: LoadPlanResult;
  plants: Plant[];
  trucks: Truck[];
  workers: Worker[];
  onSubmit: (tickets: TicketCreateInput[]) => Promise<void>;
}

export function DispatchAllDialog({
  open,
  onOpenChange,
  order,
  loadPlan,
  plants,
  trucks,
  workers,
  onSubmit,
}: DispatchAllDialogProps) {
  const [plantId, setPlantId] = useState("");
  const [truckId, setTruckId] = useState("");
  const [driverId, setDriverId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const drivers = workers.filter((w) => w.workerType === "driver");
  const remainingLoads = loadPlan.loads.filter((l) => l.status === "planned");

  async function handleSubmit() {
    if (!plantId || !truckId) return;
    setSubmitting(true);
    try {
      const tickets: TicketCreateInput[] = remainingLoads.map((load) => ({
        orderId: order.id,
        customerId: order.customerId,
        jobId: order.jobId ?? undefined,
        mixId: order.mixId,
        plantId,
        truckId,
        driverId: driverId || undefined,
        loadNumber: load.loadNumber,
        totalLoads: load.totalLoads,
        quantityYd: load.quantityYd,
        quantityOrdered: order.quantityOrdered,
        quantityUnit: order.quantityUnit,
        scheduledTime: load.plannedArriveTime,
        createdBy: "manual",
      }));
      await onSubmit(tickets);
      onOpenChange(false);
      setPlantId("");
      setTruckId("");
      setDriverId(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Dispatch All Remaining Loads</DialogTitle>
          <DialogDescription>
            Create {remainingLoads.length} ticket{remainingLoads.length !== 1 ? "s" : ""} for
            order {order.orderNumber}. All loads will use the same plant, truck, and driver.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="rounded-md border p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Loads to dispatch</span>
              <span className="font-medium">{remainingLoads.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total quantity</span>
              <span className="font-medium">
                {remainingLoads.reduce((sum, l) => sum + l.quantityYd, 0)} {order.quantityUnit}
              </span>
            </div>
          </div>

          {/* Plant select */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Plant *</label>
            <Select value={plantId} onValueChange={setPlantId}>
              <SelectTrigger>
                <SelectValue placeholder="Select plant" />
              </SelectTrigger>
              <SelectContent>
                {plants.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Truck select */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Truck *</label>
            <Select value={truckId} onValueChange={setTruckId}>
              <SelectTrigger>
                <SelectValue placeholder="Select truck" />
              </SelectTrigger>
              <SelectContent>
                {trucks.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.truckNumber} {t.name ? `\u2014 ${t.name}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Driver select (optional) */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Driver</label>
            <Select value={driverId ?? "__none__"} onValueChange={(v) => setDriverId(v === "__none__" ? null : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select driver (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">None</SelectItem>
                {drivers.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.firstName} {d.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!plantId || !truckId || submitting}>
            {submitting ? "Dispatching..." : `Dispatch ${remainingLoads.length} Loads`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
