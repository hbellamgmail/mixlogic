import type { TicketDetailViewModel } from "@dcop/types";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { capitalize, formatCurrency } from "@/lib/format";

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{value ?? "—"}</span>
    </div>
  );
}

type TicketLine = TicketDetailViewModel["lines"][number];

function qtyLabel(value: number | null | undefined, unit: string, emptyLabel = "—"): string {
  return value != null ? `${value} ${unit}` : emptyLabel;
}

function returnedMaterialLabel(value: number | null | undefined, unit: string): string {
  if (value == null || value === 0) return "None";
  return `${value} ${unit}`;
}

function sourceLabel(source: string): string {
  if (source === "order_line") return "Order line";
  if (source === "auto_applied") return "Automatic";
  if (source === "batch_import") return "Batch import";
  return capitalize(source);
}

function lineTypeBadgeVariant(lineType: TicketLine["lineType"]) {
  if (lineType === "primary") return "default";
  if (lineType === "extra") return "info";
  return "secondary";
}

function lineageLabel(line: TicketLine): string {
  const lineage = [];
  if (line.orderLineId) lineage.push("order lineage");
  if (line.projectLineId) lineage.push("project lineage");
  return lineage.length > 0 ? lineage.join(" / ") : "no order or project lineage";
}

function priceLabel(line: TicketLine): string {
  if (line.amount != null) return formatCurrency(line.amount);
  if (line.unitPrice != null) return `${formatCurrency(line.unitPrice)} / ${line.unit}`;
  return "—";
}

function chargeQuantity(line: TicketLine): number | null {
  return line.billableQty ?? line.shippedQty ?? line.plannedQty;
}

function chargeAmount(line: TicketLine): number | null {
  if (line.waived) return 0;
  if (line.amount != null) return line.amount;
  const quantity = chargeQuantity(line);
  if (line.unitPrice != null && quantity != null) return line.unitPrice * quantity;
  return null;
}

function chargeAmountLabel(line: TicketLine): string {
  if (line.waived) return "Waived";
  const amount = chargeAmount(line);
  return amount != null ? formatCurrency(amount) : "—";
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
  const primaryLine = ticket.lines.find((line) => line.lineType === "primary") ?? ticket.lines[0] ?? null;
  const primaryUnit = primaryLine?.unit ?? ticket.quantityUnit;
  const pricedLines = ticket.lines.filter((line) =>
    line.amount != null || line.unitPrice != null || line.lineType === "extra");
  const chargeTotal = pricedLines.reduce((sum, line) => sum + (chargeAmount(line) ?? 0), 0);
  const hasLegacyRows = extras.length > 0 || ticketAdditives.length > 0;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Product & Fulfillment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {ticket.lines.length === 0 ? (
            <p className="text-sm text-muted-foreground">No normalized lines on this ticket.</p>
          ) : (
            <>
              {primaryLine && (
                <div className="rounded-lg border bg-muted/30 px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{primaryLine.productLabel}</span>
                        <Badge variant="default">Primary</Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {sourceLabel(primaryLine.source)} / {lineageLabel(primaryLine)}
                      </p>
                    </div>
                    <div className="text-right text-sm tabular-nums">
                      <div>{priceLabel(primaryLine)}</div>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-5">
                    <div>
                      <p className="text-xs text-muted-foreground">Planned Load</p>
                      <p className="text-sm font-semibold tabular-nums">
                        {qtyLabel(primaryLine.plannedQty ?? ticket.quantityYd, primaryUnit)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Shipped / Batched</p>
                      <p className="text-sm font-semibold tabular-nums">
                        {qtyLabel(primaryLine.shippedQty ?? ticket.quantityBatched, primaryUnit, "Not recorded")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Discharged</p>
                      <p className="text-sm font-semibold tabular-nums">
                        {qtyLabel(primaryLine.dischargedQty ?? ticket.quantityDischarged, primaryUnit, "Not recorded")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Returned Material</p>
                      <p className="text-sm font-semibold tabular-nums">
                        {returnedMaterialLabel(primaryLine.returnedQty ?? ticket.quantityReturned, primaryUnit)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Billable / Delivered</p>
                      <p className="text-sm font-semibold tabular-nums">
                        {qtyLabel(primaryLine.billableQty ?? ticket.fulfilledQuantityYd, primaryUnit, "Not set")}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Ticket Lines ({ticket.lines.length})
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Shipment quantities are tracked per product line.
                  </p>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead className="text-right">Planned</TableHead>
                      <TableHead className="text-right">Shipped</TableHead>
                      <TableHead className="text-right">Discharged</TableHead>
                      <TableHead className="text-right">Returned Material</TableHead>
                      <TableHead className="text-right">Billable</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ticket.lines.map((line) => (
                      <TableRow key={line.id}>
                        <TableCell>
                          <Badge variant={lineTypeBadgeVariant(line.lineType)}>
                            {capitalize(line.lineType)}
                          </Badge>
                        </TableCell>
                        <TableCell className="w-64">
                          <p className="font-medium">{line.productLabel}</p>
                          {line.notes && <p className="mt-1 text-xs text-muted-foreground">{line.notes}</p>}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="flex flex-wrap gap-1">
                              <Badge variant={line.source === "auto_applied" ? "info" : "secondary"}>
                                {sourceLabel(line.source)}
                              </Badge>
                              {line.waived && <Badge variant="secondary">Waived</Badge>}
                            </div>
                            <p className="text-xs text-muted-foreground">{lineageLabel(line)}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {qtyLabel(line.plannedQty, line.unit)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {qtyLabel(line.shippedQty, line.unit)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {qtyLabel(line.dischargedQty, line.unit)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {returnedMaterialLabel(line.returnedQty, line.unit)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {qtyLabel(line.billableQty, line.unit)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {priceLabel(line)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Charges & Billing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {pricedLines.length === 0 ? (
            <p className="text-sm text-muted-foreground">No priced ticket lines on this ticket.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Charge Line</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pricedLines.map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{line.productLabel}</span>
                        <Badge variant={lineTypeBadgeVariant(line.lineType)}>
                          {capitalize(line.lineType)}
                        </Badge>
                        {line.waived && <Badge variant="secondary">Waived</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={line.source === "auto_applied" ? "info" : "secondary"}>
                        {sourceLabel(line.source)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {qtyLabel(chargeQuantity(line), line.unit)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {line.unitPrice != null ? `${formatCurrency(line.unitPrice)} / ${line.unit}` : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {chargeAmountLabel(line)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <div className="space-y-1 border-t pt-3">
            <Row label="Line Charge Total" value={formatCurrency(chargeTotal)} />
            <Row label="Billing Status" value={capitalize(ticket.billingStatus)} />
            <Row label="Wait Time" value={ticket.waitTimeMin != null ? `${ticket.waitTimeMin} min` : null} />
            <div className="flex flex-wrap gap-2 py-1">
              {ticket.isShortLoad && <Badge variant="warning">Short Load</Badge>}
              {ticket.isOvertime && <Badge variant="warning">Overtime</Badge>}
            </div>
          </div>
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

      {hasLegacyRows && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Legacy Extra/Additive Tables</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {extras.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Legacy Extras ({extras.length})
                </p>
                <div className="space-y-2">
                  {extras.map((ext) => (
                    <div key={ext.id} className="flex items-center justify-between rounded border px-3 py-2">
                      <div className="text-sm">
                        <span className="font-medium">{ext.extraId}</span>
                        <span className="ml-2 text-muted-foreground">
                          {ext.quantity} x {formatCurrency(ext.unitPrice)} = {formatCurrency(ext.amount)}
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
              </div>
            )}

            {ticketAdditives.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Legacy Additives ({ticketAdditives.length})
                </p>
                <div className="space-y-2">
                  {ticketAdditives.map((add) => (
                    <div key={add.id} className="flex items-center justify-between rounded border px-3 py-2">
                      <div className="text-sm">
                        <span className="font-medium">{add.additiveId}</span>
                        <span className="ml-2 text-muted-foreground">
                          {add.dosage} {add.dosageUom}
                        </span>
                        {add.notes && (
                          <span className="ml-2 text-muted-foreground">- {add.notes}</span>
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
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
