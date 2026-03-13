import type { JobViewModel } from "@dcop/types";

import { Badge } from "@/components/ui/badge";
import { toneToBadgeVariant } from "@/lib/tone";

export function JobStatusBadge({ job }: { job: JobViewModel }) {
  return <Badge variant={toneToBadgeVariant(job.priority)}>{job.stageLabel}</Badge>;
}
