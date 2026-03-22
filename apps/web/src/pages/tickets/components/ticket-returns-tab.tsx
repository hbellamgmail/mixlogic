import type { TicketDetailViewModel } from "@dcop/types";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { capitalize } from "@/lib/format";

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value ?? "—"}</span>
    </div>
  );
}

const OUTCOME_LABELS: Record<string, string> = {
  cancelled: "Cancelled",
  rejected_not_billable: "Rejected (Not Billable)",
  rejected_billable: "Rejected (Billable)",
  rejected_disputed: "Rejected (Disputed)",
};

interface TicketReturnsTabProps {
  ticket: TicketDetailViewModel;
}

export function TicketReturnsTab({ ticket }: TicketReturnsTabProps) {
  const hasReturn = ticket.returnReason != null;
  const hasOutcome = ticket.outcome != null;
  const hasVoid = ticket.voidedAt != null;
  const hasAnything = hasReturn || hasOutcome || hasVoid;

  if (!hasAnything) {
    return (
      <Card className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-sm font-medium">No returns, rejections, or exceptions</p>
        <p className="mt-1 text-sm text-muted-foreground">
          This ticket has no return, rejection, cancellation, or void records.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Return */}
      {hasReturn && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Return</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <Row label="Reason" value={ticket.returnReason ? capitalize(ticket.returnReason) : null} />
            <Row label="Disposition" value={ticket.returnDisposition ? capitalize(ticket.returnDisposition) : null} />
            <Row label="Qty Returned" value={ticket.quantityReturned != null ? `${ticket.quantityReturned} ${ticket.quantityUnit}` : null} />
            {ticket.returnNotes && (
              <div className="pt-2">
                <p className="text-xs text-muted-foreground">Notes</p>
                <p className="mt-0.5 text-sm">{ticket.returnNotes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Outcome (cancel or reject) */}
      {hasOutcome && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {ticket.outcome === "cancelled" ? "Cancellation" : "Rejection"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <Row label="Outcome" value={OUTCOME_LABELS[ticket.outcome!] ?? ticket.outcome} />
            <Row
              label="At"
              value={ticket.outcomeAt ? new Date(ticket.outcomeAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : null}
            />
            <Row label="Reason" value={ticket.outcomeReason ? capitalize(ticket.outcomeReason) : null} />
            <Row label="By" value={ticket.outcomeBy} />
            {ticket.outcomeNotes && (
              <div className="pt-2">
                <p className="text-xs text-muted-foreground">Notes</p>
                <p className="mt-0.5 text-sm">{ticket.outcomeNotes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Void */}
      {hasVoid && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Void</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <Row
              label="Voided At"
              value={ticket.voidedAt ? new Date(ticket.voidedAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : null}
            />
            <Row label="Voided By" value={ticket.voidedBy} />
            {ticket.voidReason && (
              <div className="pt-2">
                <p className="text-xs text-muted-foreground">Reason</p>
                <p className="mt-0.5 text-sm">{ticket.voidReason}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
