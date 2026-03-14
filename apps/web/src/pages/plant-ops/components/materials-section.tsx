import type { SiloViewModel } from "@dcop/types";

import { SiloGauge } from "./silo-gauge";

export function MaterialsSection({ silos }: { silos: SiloViewModel[] }) {
  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Materials
      </h2>
      <div className="space-y-3">
        {silos.map((silo) => (
          <SiloGauge key={silo.id} silo={silo} />
        ))}
      </div>
    </div>
  );
}
