import type { OrderDetailViewModel, PlannedLoad, Plant, Truck, Worker, TicketCreateInput } from "@dcop/types";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { formatTime } from "@/lib/format";

interface DispatchLoadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderDetailViewModel;
  load: PlannedLoad;
  plants: Plant[];
  trucks: Truck[];
  workers: Worker[];
  timezone?: string | null;
  onSubmit: (input: TicketCreateInput) => Promise<void>;
}

export function DispatchLoadDialog({
  open,
  onOpenChange,
  order,
  load,
  plants,
  trucks,
  workers,
  timezone,
  onSubmit,
}: DispatchLoadDialogProps) {
  const [plantId, setPlantId] = useState("");
  const [truckId, setTruckId] = useState("");
  const [driverId, setDriverId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const drivers = workers.filter((w) => w.workerType === "driver");

  async function handleSubmit() {
    if (!plantId || !truckId) return;
    setSubmitting(true);
    try {
      await onSubmit({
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
      });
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
          <DialogTitle>Dispatch Load {load.loadNumber}/{load.totalLoads}</DialogTitle>
          <DialogDescription>
            Assign a plant, truck, and driver for this load.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Read-only order info */}
          <div className="grid grid-cols-2 gap-3 rounded-md border p-3 text-sm">
            <div>
              <span className="text-xs uppercase text-muted-foreground">Customer</span>
              <p className="font-medium">{order.customerName}</p>
            </div>
            <div>
              <span className="text-xs uppercase text-muted-foreground">Mix</span>
              <p className="font-medium">{order.mixName}</p>
            </div>
            <div>
              <span className="text-xs uppercase text-muted-foreground">Quantity</span>
              <p className="font-medium">{load.quantityYd} {order.quantityUnit}</p>
            </div>
            <div>
              <span className="text-xs uppercase text-muted-foreground">Arrive Time</span>
              <p className="font-medium">{formatTime(load.plannedArriveTime, timezone)}</p>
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
            {submitting ? "Dispatching..." : "Dispatch Load"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
