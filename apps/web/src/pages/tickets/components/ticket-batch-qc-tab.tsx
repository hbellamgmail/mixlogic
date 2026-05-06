import type { TicketDetailViewModel } from "@dcop/types";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{value ?? "—"}</span>
    </div>
  );
}

interface TicketBatchQcTabProps {
  ticket: TicketDetailViewModel;
}

export function TicketBatchQcTab({ ticket }: TicketBatchQcTabProps) {
  const hasActualWeights = ticket.actualWeights && Object.keys(ticket.actualWeights).length > 0;
  const hasTargetWeights = ticket.targetWeights && Object.keys(ticket.targetWeights).length > 0;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Batch Data */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Batch Data</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <Row label="Qty Ordered" value={ticket.quantityOrdered != null ? `${ticket.quantityOrdered} ${ticket.quantityUnit}` : null} />
          <Row label="Qty Batched" value={ticket.quantityBatched != null ? `${ticket.quantityBatched} ${ticket.quantityUnit}` : null} />
          <Row label="Qty Discharged" value={ticket.quantityDischarged != null ? `${ticket.quantityDischarged} ${ticket.quantityUnit}` : null} />
          <Row label="Returned Material" value={ticket.quantityReturned != null ? `${ticket.quantityReturned} ${ticket.quantityUnit}` : "None"} />
          <div className="my-2 border-t" />
          <Row label="Water Total" value={ticket.waterTotal != null ? `${ticket.waterTotal} gal` : null} />
          <Row label="Water Withheld" value={ticket.waterWithheld != null ? `${ticket.waterWithheld} gal` : null} />
          <Row label="Max Water at Site" value={ticket.maxWaterAllowedAtSite != null ? `${ticket.maxWaterAllowedAtSite} gal` : null} />
          <Row label="Water Added at Site" value={ticket.waterAddedAtSite != null ? `${ticket.waterAddedAtSite} gal` : null} />
        </CardContent>
      </Card>

      {/* QC Readings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">QC Readings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <Row label="Slump" value={ticket.slump != null ? `${ticket.slump} in` : null} />
          <Row label="Air Content" value={ticket.airContent != null ? `${ticket.airContent}%` : null} />
          <Row label="Concrete Temp" value={ticket.concreteTemperature != null ? `${ticket.concreteTemperature}°F` : null} />
          <Row label="Ambient Temp" value={ticket.ambientTemperature != null ? `${ticket.ambientTemperature}°F` : null} />
          <Row label="Unit Weight" value={ticket.unitWeight != null ? `${ticket.unitWeight} lb/ft³` : null} />
          <div className="my-2 border-t" />
          <Row label="Time Limit for Discharge" value={ticket.timeLimitForDischarge != null ? `${ticket.timeLimitForDischarge} min` : null} />
          <Row label="Discharge Exceeded" value={ticket.dischargeTimeExceeded ? "Yes" : "No"} />
        </CardContent>
      </Card>

      {/* Actual Weights */}
      {hasActualWeights && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Actual Weights</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {Object.entries(ticket.actualWeights!).map(([key, val]) => (
              <Row key={key} label={key} value={`${val} lb`} />
            ))}
          </CardContent>
        </Card>
      )}

      {/* Target Weights */}
      {hasTargetWeights && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Target Weights</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {Object.entries(ticket.targetWeights!).map(([key, val]) => (
              <Row key={key} label={key} value={`${val} lb`} />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
