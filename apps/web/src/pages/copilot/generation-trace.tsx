import type { CopilotStreamEventSuggestion } from "@dcop/types";
import {
  ArrowRight,
  Bot,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Loader2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { StreamPhase, StreamToolCall } from "@/hooks/use-copilot-stream";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Phase timeline                                                     */
/* ------------------------------------------------------------------ */

function PhaseTimeline({ phases, isStreaming }: { phases: StreamPhase[]; isStreaming: boolean }) {
  if (phases.length === 0) return null;

  return (
    <div className="space-y-2">
      {phases.map((phase, i) => {
        const isLatest = i === phases.length - 1;
        const isActive = isLatest && isStreaming;
        return (
          <div key={`${phase.phase}-${i}`} className="flex items-center gap-2 text-sm">
            {isActive ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
            )}
            <span className={cn("text-sm", isActive ? "text-foreground font-medium" : "text-muted-foreground")}>
              {phase.message}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Tool call log                                                      */
/* ------------------------------------------------------------------ */

function formatToolName(name: string) {
  return name.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()).trim();
}

function ToolCallLog({ toolCalls }: { toolCalls: StreamToolCall[] }) {
  if (toolCalls.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <Database className="h-3 w-3" />
        Data Retrieval
      </p>
      <div className="space-y-1 pl-1">
        {toolCalls.map((tc, i) => (
          <div key={`${tc.toolName}-${i}`} className="flex items-center gap-2 text-xs">
            <span className="font-medium text-foreground">{formatToolName(tc.toolName)}</span>
            {tc.summary ? (
              <>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
                <span className="truncate text-muted-foreground">{tc.summary.slice(0, 80)}</span>
              </>
            ) : (
              <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
            )}
            {tc.durationMs !== undefined && tc.durationMs > 0 && (
              <Badge variant="secondary" className="ml-auto h-4 px-1.5 text-[10px]">
                {tc.durationMs}ms
              </Badge>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Reasoning stream — collapsible                                     */
/* ------------------------------------------------------------------ */

function ReasoningStream({ text, isStreaming }: { text: string; isStreaming: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (isStreaming && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [text, isStreaming]);

  if (!text) return null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <Brain className="h-3 w-3" />
          Agent Reasoning
        </p>
        {!isStreaming && (
          <button
            type="button"
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? (
              <><ChevronUp className="h-3 w-3" /> Collapse</>
            ) : (
              <><ChevronDown className="h-3 w-3" /> Show full</>
            )}
          </button>
        )}
      </div>
      <div
        ref={containerRef}
        className={cn(
          "overflow-y-auto rounded-md border bg-muted/30 p-3 text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap transition-all",
          isStreaming || expanded ? "max-h-[32rem]" : "max-h-32",
        )}
      >
        {text}
        {isStreaming && (
          <span className="inline-block h-4 w-1.5 animate-pulse bg-primary ml-0.5 align-text-bottom" />
        )}
      </div>
      {!isStreaming && !expanded && text.length > 400 && (
        <button
          type="button"
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          onClick={() => setExpanded(true)}
        >
          Show full reasoning →
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Suggestion preview                                                 */
/* ------------------------------------------------------------------ */

function SuggestionPreviewList({ suggestions }: { suggestions: CopilotStreamEventSuggestion["suggestion"][] }) {
  if (suggestions.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <Sparkles className="h-3 w-3" />
        Suggestions ({suggestions.length})
      </p>
      <div className="space-y-2">
        {suggestions.map((s) => (
          <div key={s.id} className="rounded-md border p-3 space-y-1">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium">{s.title}</p>
              <Badge variant={s.severity === "critical" ? "danger" : s.severity === "warning" ? "warning" : "info"} className="h-5 text-xs capitalize">
                {s.severity}
              </Badge>
              <span className="ml-auto text-xs text-muted-foreground">{Math.round(s.confidence * 100)}%</span>
            </div>
            <p className="text-sm text-muted-foreground">{s.reasoning}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Completion / error banners                                         */
/* ------------------------------------------------------------------ */

function CompletionBanner({ planningDate, totalSuggestions, durationMs }: { planningDate: string; totalSuggestions: number; durationMs: number }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-success/30 bg-success/5 px-3 py-2 text-sm text-success">
      <CheckCircle2 className="h-4 w-4" />
      Generated {totalSuggestions} suggestion{totalSuggestions !== 1 ? "s" : ""} for {planningDate} in {(durationMs / 1000).toFixed(1)}s
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
      <AlertCircle className="h-4 w-4" />
      {message}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

interface GenerationTraceProps {
  phases: StreamPhase[];
  toolCalls: StreamToolCall[];
  reasoningText: string;
  suggestions: CopilotStreamEventSuggestion["suggestion"][];
  isStreaming: boolean;
  isComplete: boolean;
  completion: { planningDate: string; totalSuggestions: number; durationMs: number } | null;
  error: string | null;
  onCancel: () => void;
}

export function GenerationTrace({
  phases,
  toolCalls,
  reasoningText,
  suggestions,
  isStreaming,
  isComplete,
  completion,
  error,
  onCancel,
}: GenerationTraceProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Auto-open details while streaming, collapse on completion
  useEffect(() => {
    if (isStreaming) setDetailsOpen(true);
    else if (isComplete) setDetailsOpen(false);
  }, [isStreaming, isComplete]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="h-4 w-4 text-muted-foreground" />
            Generation Trace
            {isStreaming && (
              <Badge variant="secondary" className="ml-1 h-5 text-xs animate-pulse">
                Live
              </Badge>
            )}
          </CardTitle>
          <div className="flex items-center gap-2">
            {isStreaming && (
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={onCancel}>
                Cancel
              </Button>
            )}
            {!isStreaming && (phases.length > 0 || reasoningText) && (
              <button
                type="button"
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setDetailsOpen((v) => !v)}
              >
                {detailsOpen ? (
                  <><ChevronUp className="h-3 w-3" /> Hide details</>
                ) : (
                  <><ChevronDown className="h-3 w-3" /> Show details</>
                )}
              </button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Always show completion/error banners */}
        {isComplete && completion && (
          <CompletionBanner
            planningDate={completion.planningDate}
            totalSuggestions={completion.totalSuggestions}
            durationMs={completion.durationMs}
          />
        )}
        {error && <ErrorBanner message={error} />}

        {/* Collapsible detail: phases, tools, reasoning, suggestions */}
        {(isStreaming || detailsOpen) && (
          <div className="space-y-4">
            <PhaseTimeline phases={phases} isStreaming={isStreaming} />
            <ToolCallLog toolCalls={toolCalls} />
            <ReasoningStream text={reasoningText} isStreaming={isStreaming && suggestions.length === 0} />
            <SuggestionPreviewList suggestions={suggestions} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
