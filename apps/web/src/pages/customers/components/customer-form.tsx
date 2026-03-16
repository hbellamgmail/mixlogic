import type { CustomerConfigViewModel, CustomerCreateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DialogFooter } from "@/components/ui/dialog";
import { emptyToNull, nanToNull } from "@/lib/form-utils";

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "hold", label: "Hold" },
  { value: "prospect", label: "Prospect" },
];

const customerTypeOptions = [
  { value: "general_contractor", label: "General Contractor" },
  { value: "subcontractor", label: "Subcontractor" },
  { value: "homeowner", label: "Homeowner" },
  { value: "government", label: "Government" },
  { value: "developer", label: "Developer" },
  { value: "commercial_other", label: "Commercial Other" },
];

const creditStatusOptions = [
  { value: "approved", label: "Approved" },
  { value: "cod_only", label: "COD Only" },
  { value: "hold", label: "Hold" },
  { value: "pending", label: "Pending" },
];

const paymentTermsOptions = [
  { value: "cod", label: "COD" },
  { value: "net_7", label: "Net 7" },
  { value: "net_10", label: "Net 10" },
  { value: "net_15", label: "Net 15" },
  { value: "net_30", label: "Net 30" },
  { value: "net_45", label: "Net 45" },
  { value: "net_60", label: "Net 60" },
];

const priorityTierOptions = [
  { value: "strategic", label: "Strategic" },
  { value: "key", label: "Key" },
  { value: "standard", label: "Standard" },
  { value: "small", label: "Small" },
];

interface CustomerFormValues {
  name: string;
  code: string;
  externalId: string;
  status: string;
  customerType: string;
  dba: string;
  creditStatus: string;
  creditLimit: number;
  paymentTerms: string;
  taxExempt: boolean;
  poRequired: boolean;
  taxExemptCertNo: string;
  phone: string;
  email: string;
  website: string;
  billingStreet: string;
  billingCity: string;
  billingState: string;
  billingZip: string;
  billingCountry: string;
  priorityTier: string;
  defaultPlantId: string;
  notes: string;
}

interface CustomerFormProps {
  customer?: CustomerConfigViewModel;
  plants: { id: string; name: string }[];
  onSubmit: (values: CustomerCreateInput) => Promise<void> | void;
  onCancel: () => void;
}

export function CustomerForm({ customer, plants, onSubmit, onCancel }: CustomerFormProps) {
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormValues>({
    defaultValues: {
      name: customer?.name ?? "",
      code: customer?.code ?? "",
      externalId: customer?.externalId ?? "",
      status: customer?.status ?? "active",
      customerType: customer?.customerType ?? "general_contractor",
      dba: customer?.dba ?? "",
      creditStatus: customer?.creditStatus ?? "cod_only",
      creditLimit: customer?.creditLimit ?? 0,
      paymentTerms: customer?.paymentTerms ?? "cod",
      taxExempt: customer?.taxExempt ?? false,
      poRequired: customer?.poRequired ?? false,
      taxExemptCertNo: customer?.taxExemptCertNo ?? "",
      phone: customer?.phone ?? "",
      email: customer?.email ?? "",
      website: customer?.website ?? "",
      billingStreet: customer?.billingAddress?.street ?? "",
      billingCity: customer?.billingAddress?.city ?? "",
      billingState: customer?.billingAddress?.state ?? "",
      billingZip: customer?.billingAddress?.zip ?? "",
      billingCountry: customer?.billingAddress?.country ?? "US",
      priorityTier: customer?.priorityTier ?? "standard",
      defaultPlantId: customer?.defaultPlantId ?? "",
      notes: customer?.notes ?? "",
    },
  });

  const taxExempt = watch("taxExempt");

  async function handleFormSubmit(values: CustomerFormValues) {
    const hasBillingAddress = values.billingStreet.trim() && values.billingCity.trim();
    await onSubmit({
      name: values.name,
      code: values.code,
      externalId: values.externalId,
      status: values.status as CustomerCreateInput["status"],
      customerType: values.customerType as CustomerCreateInput["customerType"],
      dba: emptyToNull(values.dba),
      creditStatus: values.creditStatus as CustomerCreateInput["creditStatus"],
      creditLimit: values.creditLimit,
      paymentTerms: values.paymentTerms as CustomerCreateInput["paymentTerms"],
      taxExempt: values.taxExempt,
      poRequired: values.poRequired,
      taxExemptCertNo: values.taxExempt ? emptyToNull(values.taxExemptCertNo) : null,
      phone: emptyToNull(values.phone),
      email: emptyToNull(values.email),
      website: emptyToNull(values.website),
      billingAddress: hasBillingAddress
        ? {
            street: values.billingStreet.trim(),
            city: values.billingCity.trim(),
            state: values.billingState.trim(),
            zip: values.billingZip.trim(),
            country: values.billingCountry.trim() || "US",
          }
        : null,
      priorityTier: values.priorityTier as CustomerCreateInput["priorityTier"],
      defaultPlantId: emptyToNull(values.defaultPlantId),
      notes: emptyToNull(values.notes),
    } as CustomerCreateInput);
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
      <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
        {/* Identity */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Identity</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cust-name">Name *</Label>
              <Input id="cust-name" placeholder="e.g. Riverfront Contractors" {...register("name", { required: "Required" })} />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="cust-code">Code *</Label>
              <Input id="cust-code" placeholder="e.g. RIVFRT" {...register("code", { required: "Required" })} />
              {errors.code && <p className="text-sm text-destructive">{errors.code.message}</p>}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cust-ext">External ID *</Label>
              <Input id="cust-ext" placeholder="e.g. RIVERFRONT" {...register("externalId", { required: "Required" })} />
              {errors.externalId && <p className="text-sm text-destructive">{errors.externalId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="cust-type">Type *</Label>
              <Controller
                name="customerType"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="cust-type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {customerTypeOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cust-status">Status</Label>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="cust-status"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cust-dba">DBA</Label>
              <Input id="cust-dba" placeholder="Doing business as..." {...register("dba")} />
            </div>
          </div>
        </div>

        {/* Credit & Billing */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Credit & Billing</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cust-credit">Credit Status</Label>
              <Controller
                name="creditStatus"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="cust-credit"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {creditStatusOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cust-credit-limit">Credit Limit ($)</Label>
              <Input id="cust-credit-limit" type="number" min={0} step="any" {...register("creditLimit", { valueAsNumber: true })} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cust-terms">Payment Terms</Label>
              <Controller
                name="paymentTerms"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="cust-terms"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {paymentTermsOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cust-priority">Priority Tier</Label>
              <Controller
                name="priorityTier"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="cust-priority"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {priorityTierOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register("taxExempt")} />
              Tax Exempt
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register("poRequired")} />
              PO Required
            </label>
          </div>
          {taxExempt && (
            <div className="space-y-2">
              <Label htmlFor="cust-tax-cert">Tax Exempt Certificate #</Label>
              <Input id="cust-tax-cert" {...register("taxExemptCertNo")} />
            </div>
          )}
        </div>

        {/* Contact */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Contact</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="cust-phone">Phone</Label>
              <Input id="cust-phone" placeholder="(555) 123-4567" {...register("phone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cust-email">Email</Label>
              <Input id="cust-email" type="email" placeholder="ap@example.com" {...register("email")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cust-website">Website</Label>
              <Input id="cust-website" placeholder="www.example.com" {...register("website")} />
            </div>
          </div>
        </div>

        {/* Billing Address */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Billing Address</h3>
          <div className="space-y-2">
            <Label htmlFor="cust-street">Street</Label>
            <Input id="cust-street" placeholder="123 Main St" {...register("billingStreet")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="cust-city">City</Label>
              <Input id="cust-city" {...register("billingCity")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cust-state">State</Label>
              <Input id="cust-state" maxLength={2} placeholder="IL" {...register("billingState")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cust-zip">Zip</Label>
              <Input id="cust-zip" placeholder="60601" {...register("billingZip")} />
            </div>
          </div>
        </div>

        {/* Operations */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Operations</h3>
          <div className="space-y-2">
            <Label htmlFor="cust-plant">Default Plant</Label>
            <Controller
              name="defaultPlantId"
              control={control}
              render={({ field }) => (
                <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                  <SelectTrigger id="cust-plant"><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">None</SelectItem>
                    {plants.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Notes</h3>
          <Textarea placeholder="Internal notes..." rows={3} {...register("notes")} />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? (customer ? "Saving..." : "Adding...")
            : (customer ? "Save Changes" : "Add Customer")}
        </Button>
      </DialogFooter>
    </form>
  );
}
