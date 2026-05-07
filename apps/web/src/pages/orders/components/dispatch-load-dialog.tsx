import type { OrderDetailViewModel, PlannedLoad, Truck, TicketCreateInput } from "@dcop/types";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { dateStrInTimezone, formatTime } from "@/lib/format";
import { trpc } from "@/lib/trpc";

interface DispatchLoadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderDetailViewModel;
  load: PlannedLoad;
  defaultPlantId: string | null;
  plants: { id: string; name: string }[];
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

  // Resolve driver for the selected truck via the resolution chain
  // (schedule override → default driver → null)
  const ticketDate = dateStrInTimezone(load.plannedArriveTime, timezone);

  const resolvedDriverQuery = trpc.truck.resolveDriver.useQuery(
    { truckId, date: ticketDate },
    { enabled: !!truckId },
  );
  const resolvedDriver = resolvedDriverQuery.data ?? null;
  const primaryLine =
    order.lines.find((line) => line.id === load.primaryOrderLineId) ??
    order.lines.find((line) => line.lineType === "primary" && line.status !== "cancelled");
  const includedLines = order.lines.filter((line) =>
    line.status !== "cancelled" &&
    line.lineType !== "primary" &&
    (
      line.parentOrderLineId === primaryLine?.id ||
      (line.lineType === "extra" && !line.parentOrderLineId)
    ),
  );

  async function handleSubmit() {
    if (!plantId || !truckId) return;
    setSubmitting(true);
    try {
      await onSubmit({
        orderId: order.id,
        customerId: order.customerId,
        projectId: order.projectId ?? undefined,
        // mixId omitted — server derives from the order's primary order_line
        primaryOrderLineId: load.primaryOrderLineId ?? undefined,
        plantId,
        truckId,
        driverId: resolvedDriver?.id ?? undefined,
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
          <DialogTitle>
            {load.isReplacement ? `Dispatch Replacement ${load.displayLabel}` : `Dispatch Load ${load.displayLabel}`}
          </DialogTitle>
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
              <p className="font-medium">{load.mixLabel ?? primaryLine?.productLabel ?? order.primaryMixName ?? "Pending"}</p>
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

          {includedLines.length > 0 && (
            <div className="rounded-md border p-3 text-sm">
              <p className="text-xs font-medium uppercase text-muted-foreground">Included Lines</p>
              <div className="mt-2 space-y-1">
                {includedLines.map((line) => (
                  <div key={line.id} className="flex justify-between gap-3">
                    <span className="truncate">{line.productLabel}</span>
                    <span className="shrink-0 text-muted-foreground">{line.lineType}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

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

          {/* Driver — auto-resolved from schedule or default driver */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Driver</label>
            <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm">
              {resolvedDriverQuery.isLoading && truckId
                ? "Resolving driver..."
                : resolvedDriver
                  ? `${resolvedDriver.firstName} ${resolvedDriver.lastName}`
                  : truckId
                    ? "No driver assigned"
                    : "\u2014"}
            </div>
            <p className="text-xs text-muted-foreground">
              Auto-resolved from daily schedule or default truck driver.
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
