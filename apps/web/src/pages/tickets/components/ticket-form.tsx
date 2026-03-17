import type {
  Customer, Job, Mix, Order, Plant, TicketCreateInput, Worker,
} from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { emptyToNull, nanToNull } from "@/lib/form-utils";
import { utcToDatetimeLocal, datetimeLocalToUtc } from "@/lib/format";
import { useTenantSettings } from "@/hooks/use-tenant-settings";

interface TicketFormProps {
  orders: Order[];
  customers: Customer[];
  jobs: Job[];
  plants: Plant[];
  trucks: { id: string; truckNumber: string; name: string }[];
  workers: Worker[];
  mixes: Mix[];
  onSubmit: (values: TicketCreateInput) => Promise<void>;
  onCancel: () => void;
}

export function TicketForm({
  orders,
  customers,
  jobs,
  plants,
  trucks,
  workers,
  mixes,
  onSubmit,
  onCancel,
}: TicketFormProps) {
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  const { control, handleSubmit, watch, setValue, formState: { isSubmitting } } = useForm<TicketCreateInput>({
    defaultValues: {
      orderId: "",
      customerId: "",
      jobId: null,
      plantId: "",
      truckId: "",
      driverId: null,
      mixId: "",
      quantityYd: 0,
      quantityUnit: "yd",
      status: "scheduled",
      billingStatus: "unbilled",
      scheduledTime: new Date(),
      createdBy: "manual",
      notes: null,
    },
  });

  const selectedOrderId = watch("orderId");

  // When order is selected, auto-fill related fields
  const selectedOrder = useMemo(() => {
    return orders.find((o) => o.id === selectedOrderId) ?? null;
  }, [orders, selectedOrderId]);

  function handleOrderChange(orderId: string) {
    setValue("orderId", orderId);
    const order = orders.find((o) => o.id === orderId);
    if (order) {
      setValue("customerId", order.customerId);
      setValue("jobId", order.jobId);
      setValue("mixId", order.mixId);
      setValue("quantityYd", order.loadSize ?? order.quantityOrdered);
      setValue("quantityUnit", order.quantityUnit);
    }
  }

  // Filter drivers (workerType === "driver")
  const drivers = useMemo(
    () => workers.filter((w) => w.workerType === "driver" && w.status === "active"),
    [workers],
  );

  async function handleFormSubmit(data: TicketCreateInput) {
    await onSubmit({
      ...data,
      jobId: emptyToNull(data.jobId) as string | null,
      driverId: emptyToNull(data.driverId) as string | null,
      notes: emptyToNull(data.notes) as string | null,
    });
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6 px-1">
      {/* ORDER */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Order
        </legend>
        <div>
          <Label>Order *</Label>
          <Controller
            name="orderId"
            control={control}
            rules={{ required: true }}
            render={({ field }) => (
              <Select value={field.value} onValueChange={handleOrderChange}>
                <SelectTrigger><SelectValue placeholder="Select order" /></SelectTrigger>
                <SelectContent>
                  {orders.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.orderNumber} — {customers.find((c) => c.id === o.customerId)?.name ?? "Unknown"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </fieldset>

      {/* ASSIGNMENT */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Assignment
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Plant *</Label>
            <Controller
              name="plantId"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger><SelectValue placeholder="Select plant" /></SelectTrigger>
                  <SelectContent>
                    {plants.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div>
            <Label>Truck *</Label>
            <Controller
              name="truckId"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger><SelectValue placeholder="Select truck" /></SelectTrigger>
                  <SelectContent>
                    {trucks.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.truckNumber} — {t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div>
            <Label>Driver</Label>
            <Controller
              name="driverId"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || null)}>
                  <SelectTrigger><SelectValue placeholder="Select driver (optional)" /></SelectTrigger>
                  <SelectContent>
                    {drivers.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.firstName} {d.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div>
            <Label>Mix *</Label>
            <Controller
              name="mixId"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger><SelectValue placeholder="Select mix" /></SelectTrigger>
                  <SelectContent>
                    {mixes.map((m) => (
                      <SelectItem key={m.id} value={m.id}>{m.code} — {m.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </fieldset>

      {/* LOAD */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Load
        </legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label>Quantity *</Label>
            <Controller
              name="quantityYd"
              control={control}
              rules={{ required: true, min: 0 }}
              render={({ field }) => (
                <Input
                  type="number"
                  step="0.5"
                  value={field.value}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                />
              )}
            />
          </div>
          <div>
            <Label>Load #</Label>
            <Controller
              name="loadNumber"
              control={control}
              render={({ field }) => (
                <Input
                  type="number"
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(nanToNull(Number(e.target.value)))}
                  placeholder="Optional"
                />
              )}
            />
          </div>
          <div>
            <Label>Total Loads</Label>
            <Controller
              name="totalLoads"
              control={control}
              render={({ field }) => (
                <Input
                  type="number"
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(nanToNull(Number(e.target.value)))}
                  placeholder="Optional"
                />
              )}
            />
          </div>
        </div>
      </fieldset>

      {/* SCHEDULING */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Scheduling
        </legend>
        <div>
          <Label>Scheduled Time *</Label>
          <Controller
            name="scheduledTime"
            control={control}
            rules={{ required: true }}
            render={({ field }) => (
              <Input
                type="datetime-local"
                value={
                  field.value
                    ? utcToDatetimeLocal(field.value, tz)
                    : ""
                }
                onChange={(e) => field.onChange(datetimeLocalToUtc(e.target.value, tz))}
              />
            )}
          />
        </div>
      </fieldset>

      {/* NOTES */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Notes
        </legend>
        <Controller
          name="notes"
          control={control}
          render={({ field }) => (
            <Textarea
              rows={3}
              placeholder="Optional notes..."
              value={field.value ?? ""}
              onChange={(e) => field.onChange(e.target.value || null)}
            />
          )}
        />
      </fieldset>

      {/* Actions */}
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating..." : "Create Ticket"}
        </Button>
      </div>
    </form>
  );
}
