import type { TenantOrganizationInput, TenantSettingsViewModel } from "@dcop/types";
import { tenantOrganizationSchema } from "@dcop/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { applyValidationIssues, emptyToNull } from "@/lib/form-utils";
import { cn } from "@/lib/utils";

interface OrganizationTabProps {
  data: TenantSettingsViewModel;
  onSave: (values: TenantOrganizationInput) => Promise<void>;
  isSaving: boolean;
}

interface OrganizationFormValues {
  name: string;
  legalName: string;
  logoUrl: string;
  brandColor: string;
  companyType: TenantOrganizationInput["companyType"];
  businessLines: TenantOrganizationInput["businessLines"];
  primaryEmail: string;
  billingEmail: string;
  phone: string;
  website: string;
  address: {
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
  dotNumber: string;
  mcNumber: string;
  nrmcaMemberId: string;
  taxId: string;
  naicsCode: string;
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
    watch,
    setError,
    formState: { errors },
  } = useForm<OrganizationFormValues>({
    resolver: zodResolver(tenantOrganizationSchema) as never,
    defaultValues: {
      name: data.name,
      legalName: data.legalName ?? "",
      logoUrl: data.logoUrl ?? "",
      brandColor: data.brandColor ?? "",
      companyType: data.companyType as TenantOrganizationInput["companyType"],
      businessLines: data.businessLines as TenantOrganizationInput["businessLines"],
      primaryEmail: data.primaryEmail,
      billingEmail: data.billingEmail ?? "",
      phone: data.phone ?? "",
      website: data.website ?? "",
      address: {
        street: data.address?.street ?? "",
        city: data.address?.city ?? "",
        state: data.address?.state ?? "",
        zip: data.address?.zip ?? "",
        country: data.address?.country ?? "",
      },
      dotNumber: data.dotNumber ?? "",
      mcNumber: data.mcNumber ?? "",
      nrmcaMemberId: data.nrmcaMemberId ?? "",
      taxId: data.taxId ?? "",
      naicsCode: data.naicsCode ?? "",
    },
  });

  const watchedBrandColor = watch("brandColor");

  async function onSubmit(values: OrganizationFormValues) {
    const normalizedAddress = {
      street: values.address.street.trim(),
      city: values.address.city.trim(),
      state: values.address.state.trim(),
      zip: values.address.zip.trim(),
      country: values.address.country.trim().toUpperCase(),
    };
    const addressIsEmpty = Object.values(normalizedAddress).every((field) => field === "");
    const payload: TenantOrganizationInput = {
      name: values.name.trim(),
      legalName: emptyToNull(values.legalName),
      logoUrl: emptyToNull(values.logoUrl),
      brandColor: emptyToNull(values.brandColor),
      companyType: values.companyType,
      businessLines: values.businessLines,
      primaryEmail: values.primaryEmail.trim(),
      billingEmail: emptyToNull(values.billingEmail),
      phone: emptyToNull(values.phone),
      website: emptyToNull(values.website),
      address: addressIsEmpty ? null : normalizedAddress,
      dotNumber: emptyToNull(values.dotNumber),
      mcNumber: emptyToNull(values.mcNumber),
      nrmcaMemberId: emptyToNull(values.nrmcaMemberId),
      taxId: emptyToNull(values.taxId),
      naicsCode: emptyToNull(values.naicsCode),
    };

    try {
      await onSave(payload);
    } catch (err) {
      applyValidationIssues(err, setError);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Company Info */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Company Information
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Basic company details and identity.</p>
        </div>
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
      </div>

      {/* Branding */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Branding
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Logo and brand color for your organization.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="logoUrl">Logo URL</Label>
            <Input id="logoUrl" type="url" {...register("logoUrl")} placeholder="https://..." />
            {errors.logoUrl ? (
              <p className="text-xs text-destructive">{errors.logoUrl.message}</p>
            ) : (
              <p className="text-xs text-muted-foreground">Direct URL to your company logo.</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="brandColor">Brand Color</Label>
            <div className="flex gap-2">
              <Input
                id="brandColor"
                {...register("brandColor")}
                placeholder="Enter 6-digit hex"
                className="flex-1"
              />
              <div
                className={cn(
                  "h-9 w-9 shrink-0 rounded-md border bg-muted",
                  watchedBrandColor && "bg-transparent",
                )}
                style={watchedBrandColor ? { backgroundColor: watchedBrandColor } : undefined}
              />
            </div>
            {errors.brandColor ? (
              <p className="text-xs text-destructive">{errors.brandColor.message}</p>
            ) : (
              <p className="text-xs text-muted-foreground">6-digit hex color code.</p>
            )}
          </div>
        </div>
      </div>

      {/* Contact */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Contact Information
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="primaryEmail">Primary Email</Label>
            <Input id="primaryEmail" type="email" {...register("primaryEmail")} />
            {errors.primaryEmail && <p className="text-sm text-destructive">{errors.primaryEmail.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="billingEmail">Billing Email</Label>
            <Input id="billingEmail" type="email" {...register("billingEmail")} />
            {errors.billingEmail && <p className="text-xs text-destructive">{errors.billingEmail.message}</p>}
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
            {errors.website && <p className="text-xs text-destructive">{errors.website.message}</p>}
          </div>
        </div>
      </div>

      {/* Address */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Address
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Leave every field blank to omit your headquarters address.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="street">Street</Label>
          <Input id="street" {...register("address.street")} />
          {errors.address?.street && <p className="text-xs text-destructive">{errors.address.street.message}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Input id="city" {...register("address.city")} />
            {errors.address?.city && <p className="text-xs text-destructive">{errors.address.city.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="state">State</Label>
            <Input id="state" {...register("address.state")} />
            {errors.address?.state && <p className="text-xs text-destructive">{errors.address.state.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="zip">ZIP Code</Label>
            <Input id="zip" {...register("address.zip")} />
            {errors.address?.zip && <p className="text-xs text-destructive">{errors.address.zip.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="country">Country</Label>
            <Input id="country" {...register("address.country")} placeholder="US" maxLength={2} />
            {errors.address?.country ? (
              <p className="text-xs text-destructive">{errors.address.country.message}</p>
            ) : (
              <p className="text-xs text-muted-foreground">ISO 3166-1 alpha-2 (e.g. US, CA).</p>
            )}
          </div>
        </div>
      </div>

      {/* Industry Compliance */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Industry Compliance
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="dotNumber">DOT Number</Label>
            <Input id="dotNumber" {...register("dotNumber")} />
            {errors.dotNumber && <p className="text-xs text-destructive">{errors.dotNumber.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="mcNumber">MC Number</Label>
            <Input id="mcNumber" {...register("mcNumber")} />
            {errors.mcNumber && <p className="text-xs text-destructive">{errors.mcNumber.message}</p>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="nrmcaMemberId">NRMCA Member ID</Label>
            <Input id="nrmcaMemberId" {...register("nrmcaMemberId")} />
            {errors.nrmcaMemberId && <p className="text-xs text-destructive">{errors.nrmcaMemberId.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="taxId">Tax ID (EIN)</Label>
            <Input id="taxId" {...register("taxId")} />
            {errors.taxId && <p className="text-xs text-destructive">{errors.taxId.message}</p>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="naicsCode">NAICS Code</Label>
            <Input id="naicsCode" {...register("naicsCode")} placeholder="e.g. 327320" />
            {errors.naicsCode && <p className="text-xs text-destructive">{errors.naicsCode.message}</p>}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
