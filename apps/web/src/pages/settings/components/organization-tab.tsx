import type { TenantSettingsViewModel, TenantUpdateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

interface OrganizationTabProps {
  data: TenantSettingsViewModel;
  onSave: (values: TenantUpdateInput) => Promise<void>;
  isSaving: boolean;
}

const companyTypes = [
  { value: "producer", label: "Producer" },
  { value: "contractor", label: "Contractor" },
  { value: "supplier", label: "Supplier" },
  { value: "broker", label: "Broker" },
];

const businessLineOptions = [
  { value: "ready_mix", label: "Ready-Mix Concrete" },
  { value: "aggregates", label: "Aggregates" },
  { value: "asphalt", label: "Asphalt" },
  { value: "precast", label: "Precast" },
  { value: "block", label: "Block" },
  { value: "sand_gravel", label: "Sand & Gravel" },
];

export function OrganizationTab({ data, onSave, isSaving }: OrganizationTabProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<TenantUpdateInput>({
    defaultValues: {
      name: data.name,
      legalName: data.legalName,
      companyType: data.companyType as TenantUpdateInput["companyType"],
      businessLines: data.businessLines as TenantUpdateInput["businessLines"],
      primaryEmail: data.primaryEmail,
      billingEmail: data.billingEmail,
      phone: data.phone,
      website: data.website,
      address: data.address,
      dotNumber: data.dotNumber,
      mcNumber: data.mcNumber,
      nrmcaMemberId: data.nrmcaMemberId,
      taxId: data.taxId,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSave)} className="space-y-6">
      {/* Company Info */}
      <Card>
        <CardHeader>
          <CardTitle>Company Information</CardTitle>
          <CardDescription>Basic company details and identity.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Company Name</Label>
              <Input id="name" {...register("name")} />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="legalName">Legal Name</Label>
              <Input id="legalName" {...register("legalName")} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" value={data.slug} disabled className="text-muted-foreground" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="companyType">Company Type</Label>
              <Controller
                name="companyType"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="companyType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {companyTypes.map((t) => (
                        <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Business Lines</Label>
            <Controller
              name="businessLines"
              control={control}
              render={({ field }) => (
                <div className="flex flex-wrap gap-3">
                  {businessLineOptions.map((bl) => (
                    <label key={bl.value} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={field.value?.includes(bl.value as never) ?? false}
                        onChange={(e) => {
                          const current = field.value ?? [];
                          field.onChange(
                            e.target.checked
                              ? [...current, bl.value]
                              : current.filter((v: string) => v !== bl.value),
                          );
                        }}
                        className="h-4 w-4 rounded border-input"
                      />
                      {bl.label}
                    </label>
                  ))}
                </div>
              )}
            />
            {errors.businessLines && <p className="text-sm text-destructive">{errors.businessLines.message}</p>}
          </div>
        </CardContent>
      </Card>

      {/* Contact */}
      <Card>
        <CardHeader>
          <CardTitle>Contact Information</CardTitle>
          <CardDescription>Primary and billing contact details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="primaryEmail">Primary Email</Label>
              <Input id="primaryEmail" type="email" {...register("primaryEmail")} />
              {errors.primaryEmail && <p className="text-sm text-destructive">{errors.primaryEmail.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="billingEmail">Billing Email</Label>
              <Input id="billingEmail" type="email" {...register("billingEmail")} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" type="tel" {...register("phone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="website">Website</Label>
              <Input id="website" type="url" {...register("website")} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Address */}
      <Card>
        <CardHeader>
          <CardTitle>Address</CardTitle>
          <CardDescription>Company headquarters address.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="street">Street</Label>
            <Input id="street" {...register("address.street")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input id="city" {...register("address.city")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="state">State</Label>
              <Input id="state" {...register("address.state")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="zip">ZIP Code</Label>
              <Input id="zip" {...register("address.zip")} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Industry Compliance */}
      <Card>
        <CardHeader>
          <CardTitle>Industry Compliance</CardTitle>
          <CardDescription>DOT, FMCSA, and industry identifiers.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="dotNumber">DOT Number</Label>
              <Input id="dotNumber" {...register("dotNumber")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mcNumber">MC Number</Label>
              <Input id="mcNumber" {...register("mcNumber")} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="nrmcaMemberId">NRMCA Member ID</Label>
              <Input id="nrmcaMemberId" {...register("nrmcaMemberId")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="taxId">Tax ID (EIN)</Label>
              <Input id="taxId" {...register("taxId")} />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
