import type { TicketDetailViewModel } from "@dcop/types";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { returnDispositionLabel, returnReasonLabel } from "@/lib/status-maps";
import { getTicketOutcomeSummary } from "@/lib/ticket-utils";

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value ?? "—"}</span>
    </div>
  );
}

interface TicketReturnsTabProps {
  ticket: TicketDetailViewModel;
}

export function TicketReturnsTab({ ticket }: TicketReturnsTabProps) {
  const outcomeSummary = getTicketOutcomeSummary(ticket);
  const primaryLine = ticket.lines.find((line) => line.lineType === "primary") ?? ticket.lines[0] ?? null;
  const quantityUnit = primaryLine?.unit ?? ticket.quantityUnit;
  const returnedQty = primaryLine?.returnedQty ?? ticket.quantityReturned;
  const creditedQty = primaryLine?.billableQty ?? ticket.fulfilledQuantityYd;
  const hasReturn = ticket.returnReason != null;
  const hasOutcome = outcomeSummary.outcomeType != null;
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
            <Row label="Reason" value={ticket.returnReason ? returnReasonLabel(ticket.returnReason) : null} />
            <Row label="Disposition" value={ticket.returnDisposition ? returnDispositionLabel(ticket.returnDisposition) : null} />
            <Row label="Returned Material" value={returnedQty != null ? `${returnedQty} ${quantityUnit}` : "None"} />
            <Row label="Credited To Order" value={creditedQty != null ? `${creditedQty} ${quantityUnit}` : null} />
            {ticket.returnNotes && (
              <div className="pt-2">
                <p className="text-xs text-muted-foreground">Notes</p>
                <p className="mt-0.5 text-sm">{ticket.returnNotes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Outcome (cancel, return, reject) */}
      {hasOutcome && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Outcome</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <Row label="Outcome" value={outcomeSummary.label} />
            <Row label="Responsibility" value={outcomeSummary.responsibilityLabel} />
            <Row
              label="At"
              value={ticket.outcomeAt ? new Date(ticket.outcomeAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : null}
            />
            <Row label="Reason" value={outcomeSummary.reasonLabel} />
            <Row label="By" value={ticket.outcomeBy} />
            <Row label="Credited To Order" value={creditedQty != null ? `${creditedQty} ${quantityUnit}` : null} />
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
