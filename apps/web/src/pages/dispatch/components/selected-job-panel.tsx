import type { JobViewModel } from "@dcop/types";

import { JobStatusBadge } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { loadStatusTone, toneToBadgeVariant } from "@/lib/tone";

export function SelectedJobPanel({ job }: { job: JobViewModel }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{job.code}</p>
          <p className="mt-1 text-lg font-semibold text-foreground">{job.siteAddress}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {job.customerName} · {job.mixDescription}
          </p>
        </div>
        <JobStatusBadge job={job} />
      </div>

      <div className="rounded-lg border bg-muted/20 p-4">
        <p className="text-sm font-medium text-foreground">Dispatcher note</p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{job.dispatcherNote}</p>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium text-foreground">Loads</p>
        {job.loads.map((load) => (
          <div key={load.id} className="rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">{load.code}</p>
                <p className="mt-1 text-sm text-muted-foreground">{load.truckName}</p>
              </div>
              <Badge variant={toneToBadgeVariant(loadStatusTone(load.status))}>{load.status}</Badge>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Scheduled {load.scheduledAt} · Promise {load.promisedAt} · {load.quantityYd} yd
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
