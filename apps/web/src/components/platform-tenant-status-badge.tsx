import type { UiTone } from "@dcop/types";

import { Badge } from "@/components/ui/badge";
import { toneToBadgeVariant } from "@/lib/tone";

interface PlatformTenantStatusBadgeProps {
  label: string;
  tone: UiTone;
}

export function PlatformTenantStatusBadge({
  label,
  tone,
}: PlatformTenantStatusBadgeProps) {
  return (
    <Badge variant={toneToBadgeVariant(tone)}>
      {label}
    </Badge>
  );
}
