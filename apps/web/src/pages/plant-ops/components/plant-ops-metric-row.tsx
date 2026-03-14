/** Compact inline metric row — 5 key values for cross-plant comparison. */
export function PlantOpsMetricRow({
  lanesUp,
  lanesTotal,
  utilizationPct,
  throughputYdHr,
  trucksOnYard,
  avgTurnTimeMin,
}: {
  lanesUp: number;
  lanesTotal: number;
  utilizationPct: number;
  throughputYdHr: number;
  trucksOnYard: number;
  avgTurnTimeMin: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
      <Metric label="Lanes" value={`${lanesUp}/${lanesTotal}`} />
      <Metric label="Utilization" value={`${utilizationPct}%`} />
      <Metric label="Throughput" value={`${throughputYdHr} yd/hr`} />
      <Metric label="Queue" value={`${trucksOnYard} trucks`} />
      <Metric label="Avg Turn" value={`${avgTurnTimeMin}m`} />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-medium text-foreground">{value}</span>
    </span>
  );
}
