import type { JobViewModel } from "@dcop/types";

import { JobStatusBadge } from "@/components/shared";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function DispatchJobTable({
  jobs,
  selectedJobId,
  onSelectJob,
}: {
  jobs: JobViewModel[];
  selectedJobId: string;
  onSelectJob: (id: string) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Job</TableHead>
          <TableHead>Customer / site</TableHead>
          <TableHead>Window</TableHead>
          <TableHead>Plant</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>AI summary</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {jobs.map((job) => (
          <TableRow
            key={job.id}
            className="cursor-pointer"
            data-state={job.id === selectedJobId ? "selected" : undefined}
            onClick={() => onSelectJob(job.id)}
          >
            <TableCell className="table-row-soft">
              <div>
                <p className="font-medium text-foreground">{job.code}</p>
                <p className="mt-1 text-sm text-muted-foreground">{job.mixDescription}</p>
              </div>
            </TableCell>
            <TableCell>
              <div>
                <p className="font-medium text-foreground">{job.customerName}</p>
                <p className="mt-1 text-sm text-muted-foreground">{job.siteAddress}</p>
              </div>
            </TableCell>
            <TableCell>{job.windowLabel}</TableCell>
            <TableCell>{job.plantName}</TableCell>
            <TableCell>
              <JobStatusBadge job={job} />
            </TableCell>
            <TableCell className="max-w-xs text-sm leading-6 text-muted-foreground">
              {job.aiSummary}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
