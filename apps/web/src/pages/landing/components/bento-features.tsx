import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScrollReveal } from "./scroll-reveal";
import {
  DashboardIllustration,
  CopilotIllustration,
  FleetIllustration,
  PlantIllustration,
  SchedulingIllustration,
  AnalyticsIllustration,
} from "./illustrations";

const features: {
  illustration: ReactNode;
  title: string;
  description: string;
  large: boolean;
}[] = [
  {
    illustration: <DashboardIllustration className="h-12 w-12" />,
    title: "Unified Dashboard",
    description:
      "Batch tickets, truck status, and delivery schedules in a single view. Ready-mix pours, asphalt hauls, plant queues\u2014no more switching between five systems.",
    large: true,
  },
  {
    illustration: <CopilotIllustration className="h-12 w-12" />,
    title: "Copilot",
    description:
      "Intelligent load sequencing, diversion routing, and scheduling that respect your constraints. Suggestions you can trust\u2014or override in one click.",
    large: true,
  },
  {
    illustration: <FleetIllustration className="h-12 w-12" />,
    title: "Fleet Tracking",
    description:
      "Real-time mixer and hauler positions, ETA predictions, and exception alerts before they become jobsite problems.",
    large: false,
  },
  {
    illustration: <PlantIllustration className="h-12 w-12" />,
    title: "Plant Operations",
    description:
      "Silo levels, batch queue status, and material inventory across all your ready-mix and asphalt plants.",
    large: false,
  },
  {
    illustration: <SchedulingIllustration className="h-12 w-12" />,
    title: "Smart Scheduling",
    description:
      "Load assignment based on delivery windows, plant proximity, and fleet capacity\u2014across both product lines.",
    large: false,
  },
  {
    illustration: <AnalyticsIllustration className="h-12 w-12" />,
    title: "Operational Analytics",
    description:
      "Utilization, on-time delivery rates, and shift KPIs with drill-down by plant, fleet, or product type.",
    large: false,
  },
];

export function BentoFeatures() {
  return (
    <section id="platform" className="border-y bg-slate-50/50 py-14 dark:bg-slate-900/30 sm:py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary" className="border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            Platform
          </Badge>
          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Everything your dispatch needs. One screen.
          </h2>
        </ScrollReveal>

        <div className="mt-10 grid gap-3 sm:mt-14 sm:gap-4 md:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <ScrollReveal
              key={f.title}
              delay={i * 0.1}
              className={f.large ? "md:col-span-1 lg:col-span-2" : ""}
            >
              <div
                className={cn(
                  "group h-full rounded-xl border border-slate-200 bg-card shadow-landing-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-landing-card-hover dark:border-slate-700",
                  f.large ? "border-l-2 border-l-slate-400 p-8 dark:border-l-slate-500" : "p-6",
                )}
              >
                <div className="mb-4 text-slate-500 transition-transform duration-300 group-hover:scale-105 dark:text-slate-400">
                  {f.illustration}
                </div>
                <h3
                  className={`font-semibold ${f.large ? "text-base" : "text-sm"}`}
                >
                  {f.title}
                </h3>
                <p
                  className={`mt-2 leading-relaxed text-muted-foreground ${f.large ? "text-sm" : "text-xs"}`}
                >
                  {f.description}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
