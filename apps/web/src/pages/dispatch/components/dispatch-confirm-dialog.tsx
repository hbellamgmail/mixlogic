import type { DispatchNextLoadViewModel, FleetSidebarTruckViewModel } from "@dcop/types";
import { useEffect, useMemo, useState } from "react";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { datetimeLocalToUtc, utcToDatetimeLocal } from "@/lib/format";
import { trpc } from "@/lib/trpc";

export interface DispatchDraftViewModel {
  orderId: string;
  orderCode: string;
  customerName: string;
  projectCode: string | null;
  mixDescription: string;
  plantName: string;
  nextLoad: DispatchNextLoadViewModel;
  presetTruckId: string | null;
}

interface DispatchConfirmDialogProps {
  open: boolean;
  draft: DispatchDraftViewModel | null;
  availableTrucks: FleetSidebarTruckViewModel[];
  timezone?: string | null;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: {
    orderId: string;
    truckId: string;
    scheduledTime: Date;
    driverId?: string | null;
  }) => Promise<boolean>;
}

export function DispatchConfirmDialog({
  open,
  draft,
  availableTrucks,
  timezone,
  isSubmitting,
  onOpenChange,
  onSubmit,
}: DispatchConfirmDialogProps) {
  const [truckId, setTruckId] = useState("");
  const [scheduledLocal, setScheduledLocal] = useState("");

  useEffect(() => {
    if (!open || !draft) return;
    setTruckId(draft.presetTruckId ?? "");
    setScheduledLocal(utcToDatetimeLocal(draft.nextLoad.scheduledTime, timezone));
  }, [open, draft, timezone]);

  const selectedTruck = useMemo(
    () => availableTrucks.find((truck) => truck.id === truckId) ?? null,
    [availableTrucks, truckId],
  );

  const resolveDate = scheduledLocal ? scheduledLocal.slice(0, 10) : "";
  const resolvedDriverQuery = trpc.truck.resolveDriver.useQuery(
    { truckId, date: resolveDate },
    { enabled: open && !!truckId && !!resolveDate },
  );
  const resolvedDriver = resolvedDriverQuery.data ?? null;

  async function handleSubmit() {
    if (!draft || !truckId || !scheduledLocal) return;
    try {
      const success = await onSubmit({
        orderId: draft.orderId,
        truckId,
        scheduledTime: datetimeLocalToUtc(scheduledLocal, timezone),
        driverId: resolvedDriver?.id ?? undefined,
      });
      if (success) {
        onOpenChange(false);
      }
    } catch {
      // Toasts are handled at the mutation layer; keep the dialog open for correction.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Confirm Dispatch</DialogTitle>
          <DialogDescription>
            Review the load, truck, and scheduled time before creating the ticket.
          </DialogDescription>
        </DialogHeader>

        {draft ? (
          <div className="space-y-4">
            <div className="grid gap-3 rounded-lg border p-3 text-sm sm:grid-cols-2">
              <div>
                <span className="text-xs uppercase text-muted-foreground">Order</span>
                <p className="font-medium">{draft.orderCode}</p>
              </div>
              <div>
                <span className="text-xs uppercase text-muted-foreground">Load</span>
                <p className="font-medium">
                  {draft.nextLoad.loadLabel} · {draft.nextLoad.quantityYd} yd
                </p>
              </div>
              <div>
                <span className="text-xs uppercase text-muted-foreground">Customer</span>
                <p className="font-medium">{draft.customerName}</p>
              </div>
              <div>
                <span className="text-xs uppercase text-muted-foreground">Project</span>
                <p className="font-medium">{draft.projectCode ?? "—"}</p>
              </div>
              <div>
                <span className="text-xs uppercase text-muted-foreground">Mix</span>
                <p className="font-medium">{draft.mixDescription}</p>
              </div>
              <div>
                <span className="text-xs uppercase text-muted-foreground">Plant</span>
                <p className="font-medium">{draft.plantName}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Truck *</label>
              <Select value={truckId} onValueChange={setTruckId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select truck" />
                </SelectTrigger>
                <SelectContent>
                  {availableTrucks.map((truck) => (
                    <SelectItem key={truck.id} value={truck.id}>
                      {truck.name} · {truck.homePlantName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {availableTrucks.length === 0 && (
                <p className="text-xs text-muted-foreground">No trucks are currently available in this plant scope.</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Scheduled time *</label>
              <Input
                type="datetime-local"
                value={scheduledLocal}
                onChange={(event) => setScheduledLocal(event.target.value)}
              />
            </div>

            <div className="grid gap-3 rounded-lg border p-3 text-sm sm:grid-cols-2">
              <div>
                <span className="text-xs uppercase text-muted-foreground">Selected truck</span>
                <p className="font-medium">{selectedTruck?.name ?? "—"}</p>
              </div>
              <div>
                <span className="text-xs uppercase text-muted-foreground">Resolved driver</span>
                <p className="font-medium">
                  {resolvedDriverQuery.isLoading && truckId
                    ? "Resolving..."
                    : resolvedDriver
                      ? `${resolvedDriver.firstName} ${resolvedDriver.lastName}`
                      : truckId
                        ? "No driver assigned"
                        : "—"}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!draft || !truckId || !scheduledLocal || isSubmitting}>
            {isSubmitting ? "Dispatching..." : "Dispatch Load"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
