import type {
  CopilotMetricsViewModel,
  DecisionLogEntryViewModel,
  SuggestionViewModel,
  UiTone,
} from "@dcop/types";
import {
  Bot,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Filter,
  Pencil,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCopilotDecisions } from "@/hooks/use-copilot-decisions";
import { useMockData } from "@/hooks/use-mock-data";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Metrics bar                                                        */
/* ------------------------------------------------------------------ */

const metricTone: Record<string, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-info",
  success: "text-success",
  neutral: "text-muted-foreground",
};

function MetricStat({
  label,
  value,
  tone = "neutral",
  helper,
}: {
  label: string;
  value: string;
  tone?: UiTone;
  helper?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={cn("text-2xl font-semibold tracking-tight", metricTone[tone])}>
        {value}
      </p>
      {helper && <p className="text-xs text-muted-foreground">{helper}</p>}
    </div>
  );
}

function CopilotMetricsBar({ metrics }: { metrics: CopilotMetricsViewModel }) {
  const responded = metrics.accepted + metrics.modified + metrics.ignored;

  return (
    <Card>
      <CardContent className="p-5">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-7">
          <MetricStat
            label="Total"
            value={String(metrics.totalSuggestions)}
            helper="All-time suggestions"
          />
          <MetricStat
            label="Pending"
            value={String(metrics.pending)}
            tone={metrics.pending > 0 ? "warning" : "success"}
            helper="Awaiting response"
          />
          <MetricStat
            label="Accepted"
            value={String(metrics.accepted)}
            tone="success"
          />
          <MetricStat
            label="Modified"
            value={String(metrics.modified)}
            tone="info"
          />
          <MetricStat
            label="Ignored"
            value={String(metrics.ignored)}
            tone="neutral"
          />
          <MetricStat
            label="Adoption"
            value={`${Math.round(metrics.adoptionRate * 100)}%`}
            tone={metrics.adoptionRate >= 0.6 ? "success" : metrics.adoptionRate >= 0.4 ? "warning" : "danger"}
            helper={`${responded} responded`}
          />
          <MetricStat
            label="Override"
            value={`${Math.round(metrics.overrideRate * 100)}%`}
            tone={metrics.overrideRate <= 0.2 ? "success" : metrics.overrideRate <= 0.4 ? "warning" : "danger"}
            helper="Of accepted, modified"
          />
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Suggestion feed                                                    */
/* ------------------------------------------------------------------ */

const severityBadge: Record<string, "danger" | "warning" | "info"> = {
  critical: "danger",
  warning: "warning",
  info: "info",
  danger: "danger",
};

const toneBorder: Record<string, string> = {
  danger: "border-l-danger",
  warning: "border-l-warning",
  info: "border-l-info",
  success: "border-l-info",
  neutral: "border-l-border",
};

function SuggestionCard({
  suggestion,
  onApprove,
  onDismiss,
}: {
  suggestion: SuggestionViewModel;
  onApprove: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border border-l-[3px] bg-card px-4 py-3 shadow-sm transition-colors hover:bg-muted/30",
        toneBorder[suggestion.priorityTone],
      )}
    >
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-foreground/5">
        <Bot className="h-4 w-4 text-foreground" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-foreground">{suggestion.title}</p>
          <Badge variant={severityBadge[suggestion.priorityTone] ?? "info"} className="h-5 text-[10px]">
            {suggestion.category}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">{suggestion.reasoning}</p>
        <div className="flex items-center gap-3 pt-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <TrendingUp className="h-3 w-3" />
            {suggestion.confidenceLabel} confidence
          </span>
          {suggestion.jobCode && (
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
              {suggestion.jobCode}
            </span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button size="sm" variant="outline" className="h-7 gap-1 px-2.5 text-xs" onClick={onApprove}>
          <Check className="h-3 w-3" />
          Approve
        </Button>
        <Button size="sm" variant="ghost" className="h-7 px-2.5 text-xs text-muted-foreground" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}

type FeedFilter = "all" | "critical" | "warning" | "info";

function SuggestionFeed({ suggestions }: { suggestions: SuggestionViewModel[] }) {
  const { pendingInbox, resolvedInbox, handleDecision } = useCopilotDecisions(suggestions);
  const [filter, setFilter] = useState<FeedFilter>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return pendingInbox;
    const toneMap: Record<FeedFilter, UiTone> = {
      all: "neutral",
      critical: "danger",
      warning: "warning",
      info: "info",
    };
    return pendingInbox.filter((s) => s.priorityTone === toneMap[filter]);
  }, [pendingInbox, filter]);

  const filters: { key: FeedFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "critical", label: "Critical" },
    { key: "warning", label: "Warning" },
    { key: "info", label: "Info" },
  ];

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="h-4 w-4 text-muted-foreground" />
            Live suggestions
            {pendingInbox.length > 0 && (
              <Badge variant="secondary" className="ml-1 h-5 text-[10px]">
                {pendingInbox.length}
              </Badge>
            )}
          </CardTitle>
          <div className="flex items-center gap-1">
            <Filter className="mr-1 h-3 w-3 text-muted-foreground" />
            {filters.map((f) => (
              <Button
                key={f.key}
                size="sm"
                variant={filter === f.key ? "secondary" : "ghost"}
                className="h-6 px-2 text-[11px]"
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 space-y-2">
        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
            <CheckCircle2 className="mb-2 h-8 w-8 opacity-30" />
            <p className="text-sm">
              {pendingInbox.length === 0 ? "All suggestions reviewed" : "No suggestions match this filter"}
            </p>
          </div>
        )}
        {filtered.map((s) => (
          <SuggestionCard
            key={s.id}
            suggestion={s}
            onApprove={() => handleDecision(s.id, "approve")}
            onDismiss={() => handleDecision(s.id, "dismiss")}
          />
        ))}
        {resolvedInbox.length > 0 && (
          <div className="pt-3">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Just resolved ({resolvedInbox.length})
            </p>
            {resolvedInbox.map((entry) => (
              <div
                key={entry.itemId}
                className="flex items-center gap-2 rounded px-3 py-1.5 text-xs text-muted-foreground"
              >
                {entry.action === "approve" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span className="flex-1 truncate">{entry.item.title}</span>
                <span>{entry.timestamp}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Decision log                                                       */
/* ------------------------------------------------------------------ */

const responseIcon: Record<string, typeof CheckCircle2> = {
  accepted: CheckCircle2,
  modified: Pencil,
  ignored: EyeOff,
};

const responseLabel: Record<string, string> = {
  accepted: "Accepted",
  modified: "Modified",
  ignored: "Ignored",
};

const responseBadge: Record<string, "success" | "info" | "secondary"> = {
  accepted: "success",
  modified: "info",
  ignored: "secondary",
};

function DecisionLog({ entries }: { entries: DecisionLogEntryViewModel[] }) {
  const [showModOnly, setShowModOnly] = useState(false);

  const filtered = showModOnly
    ? entries.filter((e) => e.dispatcherResponse === "modified")
    : entries;

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Eye className="h-4 w-4 text-muted-foreground" />
            Decision log
          </CardTitle>
          <Button
            size="sm"
            variant={showModOnly ? "secondary" : "ghost"}
            className="h-6 gap-1 px-2 text-[11px]"
            onClick={() => setShowModOnly(!showModOnly)}
          >
            <Pencil className="h-3 w-3" />
            Overrides only
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Suggestion</TableHead>
              <TableHead className="w-[100px]">Type</TableHead>
              <TableHead className="w-[90px]">Severity</TableHead>
              <TableHead className="w-[100px]">Decision</TableHead>
              <TableHead className="w-[70px]">Conf.</TableHead>
              <TableHead className="w-[110px]">Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((entry) => {
              const Icon = responseIcon[entry.dispatcherResponse];
              return (
                <TableRow key={entry.id}>
                  <TableCell>
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium">{entry.title}</p>
                      {entry.modification && (
                        <p className="text-xs italic text-muted-foreground">
                          &ldquo;{entry.modification}&rdquo;
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {entry.type.replace(/_/g, " ")}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={severityBadge[entry.severity]} className="text-[10px]">
                      {entry.severity}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={responseBadge[entry.dispatcherResponse]} className="gap-1 text-[10px]">
                      <Icon className="h-3 w-3" />
                      {responseLabel[entry.dispatcherResponse]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {entry.confidenceLabel}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {entry.respondedAt}
                  </TableCell>
                </TableRow>
              );
            })}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                  No overrides to show
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export function CopilotPage() {
  const data = useMockData();

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Page header */}
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Copilot</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Intelligence operations center — review suggestions, track decisions, measure accuracy.
          </p>
        </div>

        {/* Metrics bar */}
        <CopilotMetricsBar metrics={data.copilotMetrics} />

        {/* Two-column layout: feed + decision log */}
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <SuggestionFeed suggestions={data.suggestions} />
          </div>
          <div className="lg:col-span-3">
            <DecisionLog entries={data.decisionLog} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
