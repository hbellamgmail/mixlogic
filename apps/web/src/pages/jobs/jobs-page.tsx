import { useState } from "react";

import { AppShell } from "@/components/app-shell";
import { SectionHeader } from "@/components/shared";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useCopilotDecisions } from "@/hooks/use-copilot-decisions";
import { useMockData } from "@/hooks/use-mock-data";

import { JobDetailPanel } from "./components/job-detail-panel";
import { JobRegisterTable } from "./components/job-register-table";

export function JobsPage() {
  const data = useMockData();
  const { pendingInbox } = useCopilotDecisions(data.suggestions);
  const [selectedJobId, setSelectedJobId] = useState(data.jobs[0]?.id ?? "");

  const selectedJob = data.jobs.find((j) => j.id === selectedJobId) ?? data.jobs[0];

  return (
    <AppShell
      activeNav="jobs"
      dateLabel={data.dateLabel}
      description="Customer commitments, mixes, load plans, and AI notes."
      pendingApprovals={pendingInbox.length}
      tenantName={data.tenant.name}
      title="Jobs"
      workspaceName={data.tenant.workspace}
    >
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <SectionHeader title="Job register" description="Table-first view for operations users." />
          </CardHeader>
          <CardContent>
            <JobRegisterTable
              jobs={data.jobs}
              selectedJobId={selectedJobId}
              onSelectJob={setSelectedJobId}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionHeader title="Job detail" description="Operational depth without overloading the list." />
          </CardHeader>
          <CardContent>
            {selectedJob ? <JobDetailPanel job={selectedJob} /> : null}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
