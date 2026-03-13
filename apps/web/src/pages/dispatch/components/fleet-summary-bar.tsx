import type { FleetSidebarSummaryViewModel } from "@dcop/types";

export function FleetSummaryBar({ summary }: { summary: FleetSidebarSummaryViewModel }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b px-3 py-1.5 text-[11px] text-muted-foreground">
      <span>
        <span className="font-medium text-foreground">{summary.active}</span>/{summary.total} active
      </span>
      <span className="text-border">&middot;</span>
      <span className="text-warning">{summary.idle} idle</span>
      <span className="text-border">&middot;</span>
      <span className="text-danger">{summary.down} down</span>
      {summary.dotWarningCount > 0 && (
        <>
          <span className="text-border">&middot;</span>
          <span className="inline-flex items-center gap-1 text-warning">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-warning" />
            {summary.dotWarningCount} near DOT
          </span>
        </>
      )}
    </div>
  );
}
