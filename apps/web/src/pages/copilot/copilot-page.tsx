import type {
  CopilotMetricsViewModel,
  CopilotSuggestion,
  DecisionLogEntryViewModel,
  SuggestionViewModel,
  UiTone,
} from "@dcop/types";
import {
  Bot,
  Check,
  CheckCircle2,
  Eye,
  Filter,
  Pencil,
  Sparkles,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCopilotStream } from "@/hooks/use-copilot-stream";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { offsetDateStr } from "@/lib/format";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

import { GenerationTrace } from "./generation-trace";

const metricTone: Record<string, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-info",
  success: "text-success",
  neutral: "text-muted-foreground",
};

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

const responseIcon: Record<string, typeof CheckCircle2> = {
  accepted: CheckCircle2,
  modified: Pencil,
  ignored: XCircle,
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

type FeedFilter = "all" | "critical" | "warning" | "info";

function suggestionTone(severity: CopilotSuggestion["severity"]): UiTone {
  if (severity === "critical") return "danger";
  if (severity === "warning") return "warning";
  return "info";
}

function formatSuggestionCategory(type: CopilotSuggestion["type"]) {
  return type.replace(/_/g, " ");
}

function formatConfidenceLabel(confidence: number) {
  return `${Math.round(confidence * 100)}%`;
}

function formatTimestamp(value: Date | null) {
  if (!value) return "Pending";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function mapSuggestionToViewModel(suggestion: CopilotSuggestion): SuggestionViewModel {
  const actionSummary =
    typeof suggestion.suggestedAction?.summary === "string"
      ? suggestion.suggestedAction.summary
      : suggestion.description;

  return {
    id: suggestion.id,
    title: suggestion.title,
    category: formatSuggestionCategory(suggestion.type),
    priorityTone: suggestionTone(suggestion.severity),
    jobCode: suggestion.relatedEntities.orderIds?.[0] ?? "",
    reasoning: suggestion.reasoning,
    impact: suggestion.description,
    recommendedAction: actionSummary,
    confidence: suggestion.confidence,
    confidenceLabel: formatConfidenceLabel(suggestion.confidence),
    relatedEntities: suggestion.relatedEntities,
    dispatcherResponse: suggestion.dispatcherResponse,
  };
}

function buildMetrics(recentSuggestions: CopilotSuggestion[], pendingCount: number): CopilotMetricsViewModel {
  const accepted = recentSuggestions.filter((item) => item.dispatcherResponse === "accepted").length;
  const modified = recentSuggestions.filter((item) => item.dispatcherResponse === "modified").length;
  const ignored = recentSuggestions.filter((item) => item.dispatcherResponse === "ignored").length;
  const responded = accepted + modified + ignored;

  return {
    totalSuggestions: recentSuggestions.length,
    pending: pendingCount,
    accepted,
    modified,
    ignored,
    adoptionRate: responded === 0 ? 0 : accepted / responded,
    overrideRate: accepted + modified === 0 ? 0 : modified / (accepted + modified),
  };
}

function mapDecisionEntries(recentSuggestions: CopilotSuggestion[]): DecisionLogEntryViewModel[] {
  return recentSuggestions
    .filter(
      (suggestion): suggestion is CopilotSuggestion & {
        dispatcherResponse: "accepted" | "modified" | "ignored";
      } =>
        suggestion.dispatcherResponse === "accepted" ||
        suggestion.dispatcherResponse === "modified" ||
        suggestion.dispatcherResponse === "ignored",
    )
    .map((suggestion) => ({
      id: suggestion.id,
      title: suggestion.title,
      type: suggestion.type,
      severity: suggestion.severity,
      tone: suggestionTone(suggestion.severity),
      dispatcherResponse: suggestion.dispatcherResponse,
      modification: suggestion.dispatcherModification,
      respondedAt: formatTimestamp(suggestion.respondedAt),
      confidenceLabel: formatConfidenceLabel(suggestion.confidence),
    }));
}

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
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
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
            label="Tracked"
            value={String(metrics.totalSuggestions)}
            helper="Recent suggestions"
          />
          <MetricStat
            label="Pending"
            value={String(metrics.pending)}
            tone={metrics.pending > 0 ? "warning" : "success"}
            helper="Awaiting response"
          />
          <MetricStat label="Accepted" value={String(metrics.accepted)} tone="success" />
          <MetricStat label="Modified" value={String(metrics.modified)} tone="info" />
          <MetricStat label="Ignored" value={String(metrics.ignored)} tone="neutral" />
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

function SuggestionCard({
  suggestion,
  disabled,
  onApprove,
  onModify,
  onDismiss,
}: {
  suggestion: SuggestionViewModel;
  disabled: boolean;
  onApprove: () => void;
  onModify: (modification: string) => void;
  onDismiss: () => void;
}) {
  const [isModifying, setIsModifying] = useState(false);
  const [modificationText, setModificationText] = useState("");

  const handleSubmitModification = () => {
    if (modificationText.trim()) {
      onModify(modificationText.trim());
      setIsModifying(false);
      setModificationText("");
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-l-[3px] bg-card px-4 py-3 shadow-sm transition-colors hover:bg-muted/30",
        toneBorder[suggestion.priorityTone],
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-foreground/5">
          <Bot className="h-4 w-4 text-foreground" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-foreground">{suggestion.title}</p>
            <Badge variant={severityBadge[suggestion.priorityTone] ?? "info"} className="h-5 text-xs capitalize">
              {suggestion.category}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">{suggestion.reasoning}</p>
          <p className="text-xs text-foreground/80">{suggestion.recommendedAction}</p>
          <div className="flex items-center gap-3 pt-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <TrendingUp className="h-3 w-3" />
              {suggestion.confidenceLabel} confidence
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button size="sm" variant="outline" className="h-7 gap-1 px-2.5 text-xs" onClick={onApprove} disabled={disabled}>
            <Check className="h-3 w-3" />
            Approve
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1 px-2.5 text-xs"
            onClick={() => setIsModifying(!isModifying)}
            disabled={disabled}
          >
            <Pencil className="h-3 w-3" />
            Modify
          </Button>
          <Button size="sm" variant="ghost" className="h-7 px-2.5 text-xs text-muted-foreground" onClick={onDismiss} disabled={disabled}>
            Dismiss
          </Button>
        </div>
      </div>
      {isModifying && (
        <div className="ml-10 flex items-center gap-2">
          <Input
            placeholder="Describe your modification..."
            value={modificationText}
            onChange={(e) => setModificationText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSubmitModification(); }}
            className="h-8 text-xs"
            autoFocus
          />
          <Button size="sm" className="h-8 px-3 text-xs" onClick={handleSubmitModification} disabled={!modificationText.trim()}>
            Submit
          </Button>
          <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => { setIsModifying(false); setModificationText(""); }}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

function SuggestionFeed({
  suggestions,
  isResponding,
  onRespond,
}: {
  suggestions: SuggestionViewModel[];
  isResponding: boolean;
  onRespond: (suggestionId: string, response: "accepted" | "modified" | "ignored", modification?: string) => void;
}) {
  const [filter, setFilter] = useState<FeedFilter>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return suggestions;
    const toneMap: Record<FeedFilter, UiTone> = {
      all: "neutral",
      critical: "danger",
      warning: "warning",
      info: "info",
    };
    return suggestions.filter((suggestion) => suggestion.priorityTone === toneMap[filter]);
  }, [suggestions, filter]);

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
            {suggestions.length > 0 && (
              <Badge variant="secondary" className="ml-1 h-5 text-xs">
                {suggestions.length}
              </Badge>
            )}
          </CardTitle>
          <div className="flex items-center gap-1">
            <Filter className="mr-1 h-3 w-3 text-muted-foreground" />
            {filters.map((item) => (
              <Button
                key={item.key}
                size="sm"
                variant={filter === item.key ? "secondary" : "ghost"}
                className="h-6 px-2 text-xs"
                onClick={() => setFilter(item.key)}
              >
                {item.label}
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
              {suggestions.length === 0 ? "No pending suggestions" : "No suggestions match this filter"}
            </p>
          </div>
        )}
        {filtered.map((suggestion) => (
          <SuggestionCard
            key={suggestion.id}
            suggestion={suggestion}
            disabled={isResponding}
            onApprove={() => onRespond(suggestion.id, "accepted")}
            onModify={(modification) => onRespond(suggestion.id, "modified", modification)}
            onDismiss={() => onRespond(suggestion.id, "ignored")}
          />
        ))}
      </CardContent>
    </Card>
  );
}

function DecisionLog({ entries }: { entries: DecisionLogEntryViewModel[] }) {
  const [showModOnly, setShowModOnly] = useState(false);
  const filtered = showModOnly
    ? entries.filter((entry) => entry.dispatcherResponse === "modified")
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
            className="h-6 gap-1 px-2 text-xs"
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
              <TableHead className="w-[120px]">Time</TableHead>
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
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                      {entry.type.replace(/_/g, " ")}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={severityBadge[entry.severity]} className="text-xs">
                      {entry.severity}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={responseBadge[entry.dispatcherResponse]} className="gap-1 text-xs">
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
                  No decisions to show
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export function CopilotPage() {
  const { can } = useAuth();
  const canWrite = can("copilot", "write");
  const utils = trpc.useUtils();
  const { tenantSettings } = useTenantSettings();
  const timezone = tenantSettings?.timezone ?? null;
  const defaultPlanningDate = useMemo(() => offsetDateStr(1, timezone), [timezone]);
  const [planningDate, setPlanningDate] = useState("");

  useEffect(() => {
    if (!planningDate) {
      setPlanningDate(defaultPlanningDate);
    }
  }, [defaultPlanningDate, planningDate]);

  const pendingQuery = trpc.copilot.pendingSuggestions.useQuery();
  const recentQuery = trpc.copilot.recentSuggestions.useQuery({ limit: 50 });

  const copilotStream = useCopilotStream();

  const refreshCopilot = () => Promise.all([
    utils.copilot.pendingSuggestions.invalidate(),
    utils.copilot.recentSuggestions.invalidate({ limit: 50 }),
  ]);

  const respondMutation = trpc.copilot.respondToSuggestion.useMutation({
    onSuccess: async () => {
      await refreshCopilot();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to respond to suggestion.");
    },
  });

  const pendingSuggestions = useMemo(
    () => (pendingQuery.data ?? []).map(mapSuggestionToViewModel),
    [pendingQuery.data],
  );

  const metrics = useMemo(
    () => buildMetrics(recentQuery.data ?? [], pendingSuggestions.length),
    [recentQuery.data, pendingSuggestions.length],
  );

  const decisionEntries = useMemo(
    () => mapDecisionEntries(recentQuery.data ?? []),
    [recentQuery.data],
  );

  const isLoading = pendingQuery.isLoading || recentQuery.isLoading;
  const queryError = pendingQuery.error || recentQuery.error;

  // Refresh tRPC data when stream completes
  useEffect(() => {
    if (copilotStream.isComplete && copilotStream.completion) {
      refreshCopilot();
      toast.success(
        `Generated ${copilotStream.completion.totalSuggestions} suggestion(s) for ${copilotStream.completion.planningDate} in ${(copilotStream.completion.durationMs / 1000).toFixed(1)}s`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copilotStream.isComplete]);

  const handleGenerate = () => {
    if (!planningDate) return;
    copilotStream.generate(planningDate);
  };

  const handleRespond = (suggestionId: string, response: "accepted" | "modified" | "ignored", modification?: string) => {
    respondMutation.mutate({
      suggestionId,
      response,
      ...(modification ? { modification } : {}),
    });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Copilot</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Generate live planning suggestions, review reasoning, and capture dispatcher decisions.
            </p>
          </div>
          {canWrite && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Planning Date
                </p>
                <Input
                  type="date"
                  value={planningDate}
                  onChange={(event) => setPlanningDate(event.target.value)}
                  className="w-[170px]"
                />
              </div>
              <Button
                className="gap-2"
                onClick={handleGenerate}
                disabled={!planningDate || copilotStream.isStreaming}
              >
                <Sparkles className="h-4 w-4" />
                {copilotStream.isStreaming ? "Generating..." : "Generate Suggestions"}
              </Button>
            </div>
          )}
        </div>

        <CopilotMetricsBar metrics={metrics} />

        {(copilotStream.isStreaming || copilotStream.isComplete || copilotStream.error) && (
          <GenerationTrace
            phases={copilotStream.phases}
            toolCalls={copilotStream.toolCalls}
            reasoningText={copilotStream.reasoningText}
            suggestions={copilotStream.suggestions}
            isStreaming={copilotStream.isStreaming}
            isComplete={copilotStream.isComplete}
            completion={copilotStream.completion}
            error={copilotStream.error}
            onCancel={copilotStream.cancel}
          />
        )}

        {isLoading ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Loading copilot data...
            </CardContent>
          </Card>
        ) : queryError ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-sm font-medium text-destructive">Failed to load copilot data</p>
              <p className="mt-1 text-xs text-muted-foreground">{queryError.message}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => refreshCopilot()}
              >
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <SuggestionFeed
                suggestions={pendingSuggestions}
                isResponding={respondMutation.isPending || !canWrite}
                onRespond={handleRespond}
              />
            </div>
            <div className="lg:col-span-3">
              <DecisionLog entries={decisionEntries} />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
