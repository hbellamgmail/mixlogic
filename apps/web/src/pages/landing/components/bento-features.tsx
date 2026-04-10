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
  borderColor: string;
  title: string;
  description: string;
  large: boolean;
}[] = [
  {
    illustration: <DashboardIllustration className="h-12 w-12" />,
    borderColor: "border-t-info/40",
    title: "Unified Dashboard",
    description:
      "Every system, one screen. See dispatch, fleet, plant, and order data in a single view designed for how dispatchers actually work.",
    large: true,
  },
  {
    illustration: <CopilotIllustration className="h-12 w-12" />,
    borderColor: "border-t-warning/40",
    title: "Copilot",
    description:
      "Suggestions that actually help. Auto-sequencing, diversion recommendations, and scheduling optimizations that respect your real-world constraints.",
    large: true,
  },
  {
    illustration: <FleetIllustration className="h-12 w-12" />,
    borderColor: "",
    title: "Fleet Tracking",
    description:
      "Real-time truck positions, ETA predictions, and exception alerts before they become problems.",
    large: false,
  },
  {
    illustration: <PlantIllustration className="h-12 w-12" />,
    borderColor: "",
    title: "Plant Operations",
    description:
      "Batch queue management, silo levels, and production monitoring across all your plants.",
    large: false,
  },
  {
    illustration: <SchedulingIllustration className="h-12 w-12" />,
    borderColor: "",
    title: "Smart Scheduling",
    description:
      "Optimized load assignment based on proximity, capacity, and delivery windows.",
    large: false,
  },
  {
    illustration: <AnalyticsIllustration className="h-12 w-12" />,
    borderColor: "",
    title: "Operational Analytics",
    description:
      "Shift reports, utilization trends, and delivery KPIs with drill-down capability.",
    large: false,
  },
];

export function BentoFeatures() {
  return (
    <section id="platform" className="border-y bg-muted/20 py-14 sm:py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary">Platform</Badge>
          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Everything your dispatch needs. One screen.
          </h2>
        </ScrollReveal>

        <div className="mt-10 grid gap-3 sm:mt-14 sm:gap-4 md:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <ScrollReveal
              key={f.title}
              delay={i * 0.08}
              className={f.large ? "md:col-span-1 lg:col-span-2" : ""}
            >
              <div
                className={cn(
                  "h-full rounded-xl border bg-card shadow-landing-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-landing-card-hover",
                  f.large ? "border-t-2 p-8" : "p-6",
                  f.large && f.borderColor,
                )}
              >
                <div className="mb-4">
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
