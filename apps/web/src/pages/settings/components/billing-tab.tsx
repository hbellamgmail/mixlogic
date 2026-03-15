import type { TenantSettingsViewModel } from "@dcop/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface BillingTabProps {
  data: TenantSettingsViewModel;
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="space-y-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}

function tierVariant(tier: string) {
  switch (tier) {
    case "enterprise": return "default" as const;
    case "professional": return "info" as const;
    case "starter": return "secondary" as const;
    default: return "outline" as const;
  }
}

export function BillingTab({ data }: BillingTabProps) {
  const maskedStripe = data.stripeCustomerId
    ? `${data.stripeCustomerId.slice(0, 4)}${"*".repeat(8)}${data.stripeCustomerId.slice(-4)}`
    : "Not connected";

  return (
    <div className="space-y-6">
      {/* Plan */}
      <div className="rounded-lg border bg-card p-4 space-y-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Plan
          </h2>
          <Badge variant={tierVariant(data.planTier)}>
            {data.planTier.charAt(0).toUpperCase() + data.planTier.slice(1)}
          </Badge>
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          <Stat label="Seats" value={data.planSeats} />
          <Stat label="Plant Limit" value={data.planPlantLimit} />
          <Stat label="Truck Limit" value={data.planTruckLimit} />
        </div>
      </div>

      {/* Usage */}
      <div className="rounded-lg border bg-card p-4 space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Current Usage
        </h2>
        <div className="grid gap-6 sm:grid-cols-3">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Plants</p>
            <p className="text-sm font-medium">{data.plantCount} / {data.planPlantLimit}</p>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Fleet Size</p>
            <p className="text-sm font-medium">{data.fleetSize} / {data.planTruckLimit}</p>
          </div>
          <Stat label="Drivers" value={data.driverCount} />
        </div>
      </div>

      {/* Billing Details */}
      <div className="rounded-lg border bg-card p-4 space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Billing Details
        </h2>
        <div className="grid gap-6 sm:grid-cols-3">
          <Stat label="Provider" value={data.billingProvider.charAt(0).toUpperCase() + data.billingProvider.slice(1)} />
          <Stat label="Currency" value={data.billingCurrency} />
          <Stat label="Stripe Customer ID" value={maskedStripe} />
        </div>
        <div className="pt-2">
          <Button variant="outline" disabled>
            Manage Subscription
          </Button>
        </div>
      </div>
    </div>
  );
}
