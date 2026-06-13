import { Database, FileClock, KeyRound, ShieldCheck } from "lucide-react";

const pillars = [
  {
    icon: ShieldCheck,
    title: "Tenant isolation",
    description:
      "Every producer's data is isolated by design — enforced at the data layer, not by convention.",
  },
  {
    icon: KeyRound,
    title: "Role-based access",
    description:
      "Dispatchers, plant managers, drivers, and GMs each see exactly what their role needs — nothing more.",
  },
  {
    icon: FileClock,
    title: "Audited actions",
    description:
      "Every change, human or copilot, lands in an audit trail with who, what, and when.",
  },
  {
    icon: Database,
    title: "Your systems stay authoritative",
    description:
      "DispatchIQ reads first and writes back only what you approve. Your source of record stays yours.",
  },
];

export function TrustSection() {
  return (
    <section id="security" className="border-t border-slate-800 bg-slate-900/30 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-eyebrow text-brand-400">
            Security &amp; architecture
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-4xl">
            Built for operations that can&rsquo;t stop.
          </h2>
        </div>

        <div className="mt-10 grid gap-4 sm:mt-12 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map(({ icon: Icon, title, description }) => (
            <div key={title} className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-950">
                <Icon className="h-4 w-4 text-brand-400" />
              </span>
              <h3 className="mt-4 text-sm font-semibold text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
