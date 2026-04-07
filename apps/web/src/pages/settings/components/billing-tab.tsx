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

function UsageBar({ used, limit, label }: { used: number; limit: number; label: string }) {
  const pct = limit > 0 ? Math.min((used / limit) * 100, 100) : 0;
  const tone = pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-warning" : "bg-primary";
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{used} / {limit}</p>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full transition-all ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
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
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Current Usage
        </h2>
        <div className="grid gap-6 sm:grid-cols-3">
          <UsageBar label="Plants" used={data.plantCount} limit={data.planPlantLimit} />
          <UsageBar label="Trucks" used={data.fleetSize} limit={data.planTruckLimit} />
          <UsageBar label="Drivers" used={data.driverCount} limit={data.planSeats} />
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
        <div className="space-y-1 pt-2">
          <Button variant="outline" disabled title="Contact support to change your plan.">
            Manage Subscription
          </Button>
          <p className="text-xs text-muted-foreground">
            Self-serve plan changes are coming soon. Contact support to upgrade.
          </p>
        </div>
      </div>
    </div>
  );
}
