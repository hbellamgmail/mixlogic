import type { JobViewModel } from "@dcop/types";

import { JobStatusBadge } from "@/components/shared";

export function AtRiskJobCard({ job }: { job: JobViewModel }) {
  return (
    <div className="rounded-lg border bg-muted/20 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-foreground">{job.code}</p>
            <JobStatusBadge job={job} />
          </div>
          <p className="mt-2 font-medium text-foreground">{job.siteAddress}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {job.customerName} · {job.mixDescription}
          </p>
        </div>
        <div className="text-right text-sm text-muted-foreground">
          <p>{job.windowLabel}</p>
          <p className="mt-1">{job.plantName}</p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">{job.aiSummary}</p>
    </div>
  );
}
