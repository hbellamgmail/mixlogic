import type { TicketDetailViewModel } from "@dcop/types";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { capitalize, formatCurrency } from "@/lib/format";

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{value ?? "—"}</span>
    </div>
  );
}

interface TicketCommercialTabProps {
  ticket: TicketDetailViewModel;
  extras: { id: string; extraId: string; quantity: number; unitPrice: number; amount: number; waived: boolean }[];
  ticketAdditives: { id: string; additiveId: string; dosage: number; dosageUom: string; notes: string | null }[];
  onRemoveExtra: (ticketExtraId: string) => void;
  onRemoveAdditive: (ticketAdditiveId: string) => void;
}

export function TicketCommercialTab({
  ticket,
  extras,
  ticketAdditives,
  onRemoveExtra,
  onRemoveAdditive,
}: TicketCommercialTabProps) {
  return (
    <div className="space-y-4">
      {/* Fees Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fees & Charges</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <Row label="Short Load Fee" value={ticket.shortLoadFee != null ? formatCurrency(ticket.shortLoadFee) : null} />
          <Row label="Wait Time Fee" value={ticket.waitTimeFee != null ? formatCurrency(ticket.waitTimeFee) : null} />
          <Row label="Overtime Surcharge" value={ticket.overtimeSurcharge != null ? formatCurrency(ticket.overtimeSurcharge) : null} />
          <Row label="Wait Time" value={ticket.waitTimeMin != null ? `${ticket.waitTimeMin} min` : null} />
          <Row label="Qty Fulfilled" value={ticket.fulfilledQuantityYd != null ? `${ticket.fulfilledQuantityYd} ${ticket.quantityUnit}` : null} />
          <div className="my-2 border-t" />
          <Row label="Billing Status" value={capitalize(ticket.billingStatus)} />
          {ticket.isShortLoad && (
            <div className="flex items-center gap-2 py-1">
              <Badge variant="warning">Short Load</Badge>
            </div>
          )}
          {ticket.isOvertime && (
            <div className="flex items-center gap-2 py-1">
              <Badge variant="warning">Overtime</Badge>
            </div>
          )}
        </CardContent>
      </Card>

      {/* POD */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Proof of Delivery</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <Row label="Signed By" value={ticket.signedByName} />
          <Row
            label="Signed At"
            value={
              ticket.signedAt
                ? new Date(ticket.signedAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" })
                : null
            }
          />
          <Row label="Signature" value={ticket.customerSignature ? "On file" : "Not signed"} />
        </CardContent>
      </Card>

      {/* Extras */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Extras ({extras.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {extras.length === 0 ? (
            <p className="text-sm text-muted-foreground">No extras on this ticket.</p>
          ) : (
            <div className="space-y-2">
              {extras.map((ext) => (
                <div key={ext.id} className="flex items-center justify-between rounded border px-3 py-2">
                  <div className="text-sm">
                    <span className="font-medium">{ext.extraId}</span>
                    <span className="ml-2 text-muted-foreground">
                      {ext.quantity} × {formatCurrency(ext.unitPrice)} = {formatCurrency(ext.amount)}
                    </span>
                    {ext.waived && <Badge variant="secondary" className="ml-2">Waived</Badge>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveExtra(ext.id)}
                    className="text-xs text-destructive hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Additives */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Additives ({ticketAdditives.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {ticketAdditives.length === 0 ? (
            <p className="text-sm text-muted-foreground">No additives on this ticket.</p>
          ) : (
            <div className="space-y-2">
              {ticketAdditives.map((add) => (
                <div key={add.id} className="flex items-center justify-between rounded border px-3 py-2">
                  <div className="text-sm">
                    <span className="font-medium">{add.additiveId}</span>
                    <span className="ml-2 text-muted-foreground">
                      {add.dosage} {add.dosageUom}
                    </span>
                    {add.notes && (
                      <span className="ml-2 text-muted-foreground">&mdash; {add.notes}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveAdditive(add.id)}
                    className="text-xs text-destructive hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
