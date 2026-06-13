import type { AreaConfigViewModel, PlantConfigViewModel, PlantCreateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SheetFooter } from "@/components/ui/sheet";
import { emptyToNull, nanToNull } from "@/lib/form-utils";

const statusOptions = [
  { value: "online", label: "Online" },
  { value: "offline", label: "Offline" },
  { value: "maintenance", label: "Maintenance" },
];

const protocolOptions = [
  { value: "tcp", label: "TCP" },
  { value: "modbus", label: "Modbus" },
  { value: "api", label: "API" },
];

const usStates = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY",
] as const;

const countryOptions = [
  { value: "US", label: "United States" },
  { value: "CA", label: "Canada" },
  { value: "MX", label: "Mexico" },
];

const timezoneOptions = [
  { value: "America/New_York", label: "Eastern (America/New_York)" },
  { value: "America/Chicago", label: "Central (America/Chicago)" },
  { value: "America/Denver", label: "Mountain (America/Denver)" },
  { value: "America/Los_Angeles", label: "Pacific (America/Los_Angeles)" },
  { value: "America/Phoenix", label: "Arizona (America/Phoenix)" },
  { value: "America/Anchorage", label: "Alaska (America/Anchorage)" },
  { value: "Pacific/Honolulu", label: "Hawaii (Pacific/Honolulu)" },
];

interface PlantFormProps {
  /** Pass an existing plant to pre-fill the form (edit mode). Omit for add mode. */
  plant?: PlantConfigViewModel;
  /** The areaId is the default selection — pre-set when adding within an area group. */
  areaId: string;
  /** Areas available for assignment. Drives the area selector. */
  areas: AreaConfigViewModel[];
  onSubmit: (values: PlantCreateInput) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function PlantForm({ plant, areaId, areas, onSubmit, onCancel, isSubmitting }: PlantFormProps) {
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<PlantCreateInput>({
    defaultValues: {
      name: plant?.name ?? "",
      externalId: plant?.externalId ?? "",
      areaId: plant?.areaId ?? areaId,
      status: plant?.status ?? "online",
      lat: plant?.lat ?? 0,
      lng: plant?.lng ?? 0,
      address: plant?.address ?? { street: "", city: "", state: "", zip: "", country: "US" },
      phone: plant?.phone ?? "",
      operatingHoursStart: plant?.operatingHoursStart ?? "",
      operatingHoursEnd: plant?.operatingHoursEnd ?? "",
      batchLaneCount: plant?.batchLaneCount ?? 1,
      maxDailyCapacityYd: plant?.maxDailyCapacityYd ?? undefined,
      timezone: plant?.timezone ?? "",
      batchPanelEnabled: plant?.batchPanelEnabled ?? false,
      batchPanelIp: plant?.batchPanelIp ?? "",
      batchPanelPort: plant?.batchPanelPort ?? undefined,
      batchPanelProtocol: plant?.batchPanelProtocol ?? undefined,
      batchPanelVendor: plant?.batchPanelVendor ?? "",
    },
  });

  const batchPanelEnabled = watch("batchPanelEnabled");

  function handleFormSubmit(values: PlantCreateInput) {
    const addr = values.address;
    const hasAddress = addr && (addr.street || addr.city || addr.state || addr.zip);
    onSubmit({
      ...values,
      externalId: emptyToNull(values.externalId) ?? undefined,
      address: hasAddress ? addr : null,
      phone: emptyToNull(values.phone),
      operatingHoursStart: emptyToNull(values.operatingHoursStart),
      operatingHoursEnd: emptyToNull(values.operatingHoursEnd),
      timezone: emptyToNull(values.timezone),
      batchPanelIp: emptyToNull(values.batchPanelIp),
      batchPanelVendor: emptyToNull(values.batchPanelVendor),
      maxDailyCapacityYd: nanToNull(values.maxDailyCapacityYd),
      batchPanelPort: nanToNull(values.batchPanelPort),
    });
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
      {/* Identity */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Identity</h3>
        <div className="space-y-2">
          <Label htmlFor="plant-area">Area</Label>
          <Controller
            name="areaId"
            control={control}
            rules={{ required: "Area is required" }}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="plant-area">
                  <SelectValue placeholder="Select area" />
                </SelectTrigger>
                <SelectContent>
                  {areas.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.areaId && <p className="text-sm text-destructive">{errors.areaId.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="plant-name">Plant Name</Label>
          <Input id="plant-name" placeholder="e.g. North Yard" {...register("name", { required: "Name is required" })} />
          {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plant-externalId">External ID</Label>
            <Input id="plant-externalId" placeholder="For external system reference" {...register("externalId")} />
            {errors.externalId && <p className="text-sm text-destructive">{errors.externalId.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="plant-status">Status</Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="plant-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </div>

      {/* Location */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Location</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plant-lat">Latitude</Label>
            <Input id="plant-lat" type="number" step="any" {...register("lat", { required: "Required", valueAsNumber: true })} />
            {errors.lat && <p className="text-sm text-destructive">{errors.lat.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="plant-lng">Longitude</Label>
            <Input id="plant-lng" type="number" step="any" {...register("lng", { required: "Required", valueAsNumber: true })} />
            {errors.lng && <p className="text-sm text-destructive">{errors.lng.message}</p>}
          </div>
        </div>

        {/* Address */}
        <div className="space-y-2">
          <Label htmlFor="plant-street">Street</Label>
          <Input id="plant-street" placeholder="e.g. 1200 W Division St" {...register("address.street")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plant-city">City</Label>
            <Input id="plant-city" placeholder="e.g. Chicago" {...register("address.city")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="plant-state">State</Label>
            <Controller
              name="address.state"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger id="plant-state">
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {usStates.map((st) => (
                      <SelectItem key={st} value={st}>{st}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plant-zip">ZIP Code</Label>
            <Input id="plant-zip" placeholder="e.g. 60622" {...register("address.zip")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="plant-country">Country</Label>
            <Controller
              name="address.country"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger id="plant-country">
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent>
                    {countryOptions.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="plant-timezone">Timezone</Label>
          <Controller
            name="timezone"
            control={control}
            render={({ field }) => (
              <Select value={field.value ?? ""} onValueChange={field.onChange}>
                <SelectTrigger id="plant-timezone">
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent>
                  {timezoneOptions.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </div>

      {/* Operations */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Operations</h3>
        <div className="space-y-2">
          <Label htmlFor="plant-phone">Phone</Label>
          <Input id="plant-phone" placeholder="e.g. (312) 555-0101" {...register("phone")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plant-hours-start">Operating Hours Start</Label>
            <Input id="plant-hours-start" type="time" {...register("operatingHoursStart")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="plant-hours-end">Operating Hours End</Label>
            <Input id="plant-hours-end" type="time" {...register("operatingHoursEnd")} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plant-lanes">Batch Lanes</Label>
            <Input id="plant-lanes" type="number" min={1} max={20} {...register("batchLaneCount", { valueAsNumber: true })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="plant-capacity">Max Daily Capacity (yd)</Label>
            <Input id="plant-capacity" type="number" min={0} step="any" {...register("maxDailyCapacityYd", { valueAsNumber: true })} />
          </div>
        </div>
      </div>

      {/* Batch Panel */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Batch Panel</h3>
        <div className="flex items-center gap-3">
          <Controller
            name="batchPanelEnabled"
            control={control}
            render={({ field }) => (
              <Switch id="plant-batch-enabled" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
          <Label htmlFor="plant-batch-enabled">Enable batch panel integration</Label>
        </div>
        {batchPanelEnabled && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="plant-batch-ip">IP Address</Label>
                <Input id="plant-batch-ip" placeholder="e.g. 192.168.1.10" {...register("batchPanelIp")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="plant-batch-port">Port</Label>
                <Input id="plant-batch-port" type="number" min={1} max={65535} placeholder="e.g. 502" {...register("batchPanelPort", { valueAsNumber: true })} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="plant-batch-protocol">Protocol</Label>
                <Controller
                  name="batchPanelProtocol"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || null)}>
                      <SelectTrigger id="plant-batch-protocol">
                        <SelectValue placeholder="Select protocol" />
                      </SelectTrigger>
                      <SelectContent>
                        {protocolOptions.map((p) => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="plant-batch-vendor">Vendor</Label>
                <Input id="plant-batch-vendor" placeholder="e.g. Command Alkon" {...register("batchPanelVendor")} />
              </div>
            </div>
          </>
        )}
      </div>

      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : plant ? "Save Changes" : "Add Plant"}
        </Button>
      </SheetFooter>
    </form>
  );
}
