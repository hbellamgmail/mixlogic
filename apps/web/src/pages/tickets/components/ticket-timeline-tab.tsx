import type { TicketDetailViewModel, TicketTimelineEventViewModel } from "@dcop/types";
import { CheckCircle2, Circle, AlertTriangle } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface TicketTimelineTabProps {
  ticket: TicketDetailViewModel;
  timeline: TicketTimelineEventViewModel[];
}

export function TicketTimelineTab({ ticket, timeline }: TicketTimelineTabProps) {
  // ASTM C94: check if discharge time exceeded
  const dischargeWarning =
    ticket.dischargeTimeExceeded ||
    (ticket.timeLimitForDischarge != null &&
      ticket.batchEndTime &&
      ticket.endPourTime &&
      (new Date(ticket.endPourTime).getTime() - new Date(ticket.batchEndTime).getTime()) / 60_000 >
        ticket.timeLimitForDischarge);

  return (
    <div className="space-y-4">
      {/* ASTM C94 indicator */}
      {ticket.timeLimitForDischarge != null && (
        <Card>
          <CardContent className="flex items-center gap-3 py-4">
            {dischargeWarning ? (
              <AlertTriangle className="h-5 w-5 text-danger" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-success" />
            )}
            <div>
              <p className="text-sm font-medium">
                ASTM C94 Discharge Time
              </p>
              <p className="text-sm text-muted-foreground">
                {ticket.timeLimitForDischarge} min limit
                {dischargeWarning ? " — exceeded" : " — within limit"}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ticket Lifecycle</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative ml-4 border-l border-border pl-6">
            {timeline.map((event, idx) => (
              <div key={event.label} className="relative pb-6 last:pb-0">
                {/* Dot */}
                <div className="absolute -left-[calc(1.5rem+0.5rem+1px)] top-0.5">
                  {event.isCompleted ? (
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                  ) : (
                    <Circle className="h-4 w-4 text-muted-foreground/40" />
                  )}
                </div>

                <div className="flex items-baseline justify-between gap-4">
                  <p
                    className={`text-sm font-medium ${
                      event.isCompleted ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {event.label}
                  </p>
                  <p
                    className={`shrink-0 text-sm tabular-nums ${
                      event.isCompleted ? "text-foreground" : "text-muted-foreground/60 italic"
                    }`}
                  >
                    {event.timestampLabel}
                  </p>
                </div>

                {event.elapsedFromPrevLabel && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    +{event.elapsedFromPrevLabel}
                  </p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
