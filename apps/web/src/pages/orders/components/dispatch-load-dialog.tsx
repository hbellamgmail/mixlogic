import type { OrderDetailViewModel, PlannedLoad, Truck, Worker, TicketCreateInput } from "@dcop/types";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { formatTime } from "@/lib/format";
import { trpc } from "@/lib/trpc";

interface DispatchLoadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderDetailViewModel;
  load: PlannedLoad;
  defaultPlantId: string | null;
  plants: { id: string; name: string }[];
  workers: Worker[];
  timezone?: string | null;
  onSubmit: (input: TicketCreateInput) => Promise<void>;
}

export function DispatchLoadDialog({
  open,
  onOpenChange,
  order,
  load,
  defaultPlantId,
  plants,
  workers,
  timezone,
  onSubmit,
}: DispatchLoadDialogProps) {
  const [plantId, setPlantId] = useState("");
  const [truckId, setTruckId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill plant from resolved default
  useEffect(() => {
    if (open && defaultPlantId && !plantId) {
      setPlantId(defaultPlantId);
    }
  }, [open, defaultPlantId]);

  // Fetch available trucks at the selected plant
  const availableTrucksQuery = trpc.truck.listAvailableAtPlant.useQuery(
    { plantId },
    { enabled: !!plantId },
  );
  const availableTrucks: Truck[] = (availableTrucksQuery.data ?? []) as Truck[];

  // When plant changes, reset truck selection
  useEffect(() => {
    setTruckId("");
  }, [plantId]);

  // Derive driver from selected truck
  const selectedTruck = availableTrucks.find((t) => t.id === truckId);
  const autoDriver = selectedTruck?.driverId
    ? workers.find((w) => w.id === selectedTruck.driverId)
    : null;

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
        driverId: selectedTruck?.driverId ?? undefined,
        loadNumber: load.loadNumber,
        totalLoads: load.totalLoads,
        quantityYd: load.quantityYd,
        quantityOrdered: order.quantityOrdered,
        quantityUnit: order.quantityUnit,
        scheduledTime: load.plannedArriveTime,
        createdBy: "manual",
      });
      onOpenChange(false);
      setPlantId(defaultPlantId ?? "");
      setTruckId("");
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
            Assign a truck to dispatch this load.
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

          {/* Plant select — pre-filled from default */}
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

          {/* Truck select — filtered to available trucks at plant */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Truck *</label>
            <Select value={truckId} onValueChange={setTruckId} disabled={!plantId}>
              <SelectTrigger>
                <SelectValue placeholder={
                  !plantId
                    ? "Select a plant first"
                    : availableTrucks.length === 0
                      ? "No trucks available at this plant"
                      : "Select truck"
                } />
              </SelectTrigger>
              <SelectContent>
                {availableTrucks.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.truckNumber} {t.name ? `\u2014 ${t.name}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {plantId && availableTrucks.length === 0 && !availableTrucksQuery.isLoading && (
              <p className="text-xs text-muted-foreground">
                No trucks currently available at this plant.
              </p>
            )}
          </div>

          {/* Driver — auto-filled from truck, read-only */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Driver</label>
            <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm">
              {autoDriver
                ? `${autoDriver.firstName} ${autoDriver.lastName}`
                : truckId
                  ? "No driver assigned to this truck"
                  : "\u2014"}
            </div>
            <p className="text-xs text-muted-foreground">
              Auto-filled from truck assignment.
            </p>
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
