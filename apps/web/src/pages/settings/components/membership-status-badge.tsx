import type { UiTone } from "@dcop/types";

import { Badge } from "@/components/ui/badge";

const toneVariantMap: Record<UiTone, "secondary" | "info" | "success" | "warning" | "danger"> = {
  neutral: "secondary",
  info: "info",
  success: "success",
  warning: "warning",
  danger: "danger",
};

interface MembershipStatusBadgeProps {
  label: string;
  tone: UiTone;
}

export function MembershipStatusBadge({ label, tone }: MembershipStatusBadgeProps) {
  return <Badge variant={toneVariantMap[tone]}>{label}</Badge>;
}
