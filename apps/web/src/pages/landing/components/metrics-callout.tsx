import { Monitor, Zap, Plug } from "lucide-react";

import { ScrollReveal } from "./scroll-reveal";

const capabilities = [
  {
    icon: Monitor,
    headline: "One Screen",
    label: "Every system, unified",
  },
  {
    icon: Zap,
    headline: "First Shift",
    label: "See value on day one",
  },
  {
    icon: Plug,
    headline: "Zero Rip-and-Replace",
    label: "Plugs into what you have",
  },
];

export function MetricsCallout() {
  return (
    <section className="border-y bg-slate-50/50 py-14 dark:bg-slate-900/30 sm:py-20">
      <div className="mx-auto grid max-w-5xl gap-8 px-6 text-center sm:grid-cols-3 sm:divide-x sm:divide-slate-200 sm:gap-0 sm:px-8 lg:px-16 dark:sm:divide-slate-700">
        {capabilities.map((c, i) => (
          <ScrollReveal key={c.headline} delay={i * 0.1}>
            <div className="flex flex-col items-center sm:px-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                <c.icon className="h-6 w-6 text-slate-600 dark:text-slate-400" />
              </div>
              <span className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {c.headline}
              </span>
              <p className="mt-2 text-sm text-muted-foreground">{c.label}</p>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}
