import type {
  CopilotMetricsViewModel,
  CopilotSuggestion,
  DecisionLogEntryViewModel,
  SuggestionViewModel,
  UiTone,
} from "@dcop/types";
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCopilotStream } from "@/hooks/use-copilot-stream";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { offsetDateStr } from "@/lib/format";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

import { GenerationTrace } from "./generation-trace";

// ---------------------------------------------------------------------------
// Agent tab definitions — extend this array when new agents are added
// ---------------------------------------------------------------------------

const AGENT_TABS = [
  {
    id: "scheduler-helper",
    name: "Scheduler Helper",
    description:
      "Analyzes daily schedule data — orders, driver assignments, plant coverage, and truck availability — to generate actionable optimization suggestions.",
  },
] as const;

// ---------------------------------------------------------------------------
// Lookup maps
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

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
    projectCode: suggestion.relatedEntities.orderIds?.[0] ?? "",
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

// ---------------------------------------------------------------------------
// MetricStat / CopilotMetricsBar
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// ReasoningSheet — full-detail side panel for a suggestion
// ---------------------------------------------------------------------------

function ReasoningSheet({
  suggestion,
  open,
  onClose,
}: {
  suggestion: SuggestionViewModel | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!suggestion) return null;

  const relatedCount =
    (suggestion.relatedEntities.truckIds?.length ?? 0) +
    (suggestion.relatedEntities.ticketIds?.length ?? 0) +
    (suggestion.relatedEntities.orderIds?.length ?? 0) +
    (suggestion.relatedEntities.plantIds?.length ?? 0) +
    (suggestion.relatedEntities.customerIds?.length ?? 0);

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="w-[520px] sm:w-[600px] overflow-y-auto flex flex-col gap-6">
        <SheetHeader>
          <div className="flex items-start gap-3 pr-6">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-foreground/5">
              <Bot className="h-4 w-4 text-foreground" />
            </div>
            <div className="space-y-1.5">
              <SheetTitle className="text-base leading-snug">{suggestion.title}</SheetTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={severityBadge[suggestion.priorityTone] ?? "info"} className="h-5 text-xs capitalize">
                  {suggestion.category}
                </Badge>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <TrendingUp className="h-3 w-3" />
                  {suggestion.confidenceLabel} confidence
                </span>
              </div>
            </div>
          </div>
        </SheetHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Reasoning
            </p>
            <p className="text-sm leading-relaxed text-foreground/90">
              {suggestion.reasoning}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Recommended Action
            </p>
            <p className="text-sm leading-relaxed text-foreground">
              {suggestion.recommendedAction}
            </p>
          </div>

          {relatedCount > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Related Entities
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestion.relatedEntities.truckIds?.map((id) => (
                  <span key={id} className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    Truck {id}
                  </span>
                ))}
                {suggestion.relatedEntities.orderIds?.map((id) => (
                  <span key={id} className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    Order {id}
                  </span>
                ))}
                {suggestion.relatedEntities.ticketIds?.map((id) => (
                  <span key={id} className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    Ticket {id}
                  </span>
                ))}
                {suggestion.relatedEntities.plantIds?.map((id) => (
                  <span key={id} className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    Plant {id}
                  </span>
                ))}
                {suggestion.relatedEntities.customerIds?.map((id) => (
                  <span key={id} className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    Customer {id}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// SuggestionCard — full-width with collapsible reasoning
// ---------------------------------------------------------------------------

function SuggestionCard({
  suggestion,
  disabled,
  onApprove,
  onModify,
  onDismiss,
  onViewReasoning,
}: {
  suggestion: SuggestionViewModel;
  disabled: boolean;
  onApprove: () => void;
  onModify: (modification: string) => void;
  onDismiss: () => void;
  onViewReasoning: () => void;
}) {
  const [isModifying, setIsModifying] = useState(false);
  const [modificationText, setModificationText] = useState("");
  const [reasoningOpen, setReasoningOpen] = useState(false);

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
        "flex flex-col gap-0 rounded-lg border border-l-[3px] bg-card shadow-sm transition-colors hover:bg-muted/30",
        toneBorder[suggestion.priorityTone],
      )}
    >
      {/* Header row */}
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-foreground/5">
          <Bot className="h-4 w-4 text-foreground" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-foreground">{suggestion.title}</p>
            <Badge variant={severityBadge[suggestion.priorityTone] ?? "info"} className="h-5 text-xs capitalize">
              {suggestion.category}
            </Badge>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <TrendingUp className="h-3 w-3" />
              {suggestion.confidenceLabel}
            </span>
          </div>
        </div>
        {/* Action buttons */}
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 gap-1 px-2 text-xs text-muted-foreground"
            onClick={onViewReasoning}
          >
            <BookOpen className="h-3 w-3" />
            Reasoning
          </Button>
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

      {/* Recommended action — always visible */}
      <div className="px-4 pb-2 pl-[3.25rem]">
        <p className="text-sm text-foreground/80">{suggestion.recommendedAction}</p>
      </div>

      {/* Expand reasoning toggle */}
      <button
        type="button"
        className="flex items-center gap-1.5 px-4 pb-3 pl-[3.25rem] text-xs text-muted-foreground hover:text-foreground transition-colors"
        onClick={() => setReasoningOpen((v) => !v)}
      >
        {reasoningOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {reasoningOpen ? "Hide reasoning" : "Show reasoning"}
      </button>

      {/* Collapsible reasoning */}
      {reasoningOpen && (
        <div className="border-t bg-muted/20 px-4 py-3 pl-[3.25rem]">
          <p className="text-sm leading-relaxed text-muted-foreground">{suggestion.reasoning}</p>
        </div>
      )}

      {/* Modify input */}
      {isModifying && (
        <div className="border-t px-4 py-3 pl-[3.25rem]">
          <div className="flex items-center gap-2">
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
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SuggestionFeed
// ---------------------------------------------------------------------------

function SuggestionFeed({
  suggestions,
  isResponding,
  onRespond,
}: {
  suggestions: SuggestionViewModel[];
  isResponding: boolean;
  onRespond: (suggestionId: string, response: "accepted" | "modified" | "ignored", modification?: string) => void;
}) {
  const [reasoningSheet, setReasoningSheet] = useState<SuggestionViewModel | null>(null);

  return (
    <>
      <div className="space-y-2">
        {suggestions.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
            <CheckCircle2 className="mb-2 h-8 w-8 opacity-30" />
            <p className="text-sm">No pending suggestions</p>
          </div>
        )}
        {suggestions.map((suggestion) => (
          <SuggestionCard
            key={suggestion.id}
            suggestion={suggestion}
            disabled={isResponding}
            onApprove={() => onRespond(suggestion.id, "accepted")}
            onModify={(modification) => onRespond(suggestion.id, "modified", modification)}
            onDismiss={() => onRespond(suggestion.id, "ignored")}
            onViewReasoning={() => setReasoningSheet(suggestion)}
          />
        ))}
      </div>

      <ReasoningSheet
        suggestion={reasoningSheet}
        open={reasoningSheet !== null}
        onClose={() => setReasoningSheet(null)}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// DecisionLog
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// DateControls — quick-pick chips + custom date input
// ---------------------------------------------------------------------------

const DATE_CHIPS = [
  { label: "Today", offset: 0 },
  { label: "Tomorrow", offset: 1 },
  { label: "+2 Days", offset: 2 },
  { label: "+3 Days", offset: 3 },
] as const;

function DateControls({
  planningDate,
  timezone,
  isStreaming,
  canWrite,
  onDateChange,
  onGenerate,
}: {
  planningDate: string;
  timezone: string | null;
  isStreaming: boolean;
  canWrite: boolean;
  onDateChange: (date: string) => void;
  onGenerate: () => void;
}) {
  if (!canWrite) return null;

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Planning Date
        </p>
        <div className="flex items-center gap-1.5">
          {DATE_CHIPS.map((chip) => {
            const chipDate = offsetDateStr(chip.offset, timezone);
            const isActive = planningDate === chipDate;
            return (
              <Button
                key={chip.offset}
                size="sm"
                variant={isActive ? "secondary" : "ghost"}
                className="h-8 px-3 text-xs"
                onClick={() => onDateChange(chipDate)}
              >
                {chip.label}
              </Button>
            );
          })}
          <Input
            type="date"
            value={planningDate}
            onChange={(e) => onDateChange(e.target.value)}
            className="h-8 w-[150px] text-xs"
          />
        </div>
      </div>
      <Button
        className="gap-2"
        onClick={onGenerate}
        disabled={!planningDate || isStreaming}
      >
        <Sparkles className="h-4 w-4" />
        {isStreaming ? "Generating..." : "Generate"}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// CopilotPage
// ---------------------------------------------------------------------------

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
        {/* Page header */}
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Copilot</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate live planning suggestions, review reasoning, and capture dispatcher decisions.
          </p>
        </div>

        {/* Metrics bar — global across all agents */}
        <CopilotMetricsBar metrics={metrics} />

        {/* Agent tabs */}
        <Tabs defaultValue={AGENT_TABS[0].id}>
          <TabsList>
            {AGENT_TABS.map((agent) => (
              <TabsTrigger key={agent.id} value={agent.id}>
                {agent.name}
              </TabsTrigger>
            ))}
          </TabsList>

          {AGENT_TABS.map((agent) => (
            <TabsContent key={agent.id} value={agent.id} className="mt-4 space-y-4">
              {/* Agent description */}
              <p className="text-sm text-muted-foreground">{agent.description}</p>

              {/* Date controls + generate */}
              <DateControls
                planningDate={planningDate}
                timezone={timezone}
                isStreaming={copilotStream.isStreaming}
                canWrite={canWrite}
                onDateChange={setPlanningDate}
                onGenerate={handleGenerate}
              />

              {/* Generation trace */}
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

              {/* Content: suggestions + decision log */}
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
                <Tabs defaultValue="suggestions">
                  <TabsList>
                    <TabsTrigger value="suggestions" className="gap-1.5">
                      <Bot className="h-3.5 w-3.5" />
                      Pending Suggestions
                      {pendingSuggestions.length > 0 && (
                        <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                          {pendingSuggestions.length}
                        </Badge>
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="decisions" className="gap-1.5">
                      <Eye className="h-3.5 w-3.5" />
                      Decision Log
                      {decisionEntries.length > 0 && (
                        <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                          {decisionEntries.length}
                        </Badge>
                      )}
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="suggestions" className="mt-4">
                    <SuggestionFeed
                      suggestions={pendingSuggestions}
                      isResponding={respondMutation.isPending || !canWrite}
                      onRespond={handleRespond}
                    />
                  </TabsContent>

                  <TabsContent value="decisions" className="mt-4">
                    <DecisionLog entries={decisionEntries} />
                  </TabsContent>
                </Tabs>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </AppShell>
  );
}
