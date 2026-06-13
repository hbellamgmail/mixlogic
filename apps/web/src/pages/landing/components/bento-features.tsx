import type { ReactNode } from "react";
import { ArrowRight, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Feature cards with miniature dark-UI product vignettes — small "product
 * windows" matching the hero mockup, rendered identically in both themes.
 */

function VignetteFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-lg border border-slate-800 bg-slate-950 p-3 shadow-inner",
        className,
      )}
    >
      {children}
    </div>
  );
}

function BoardVignette() {
  const rows = [
    { ticket: "T-4821", job: "Sunrise Homes · Phase 2 slab", badge: "En route", badgeClass: "bg-sky-500/15 text-sky-400", eta: "12:42" },
    { ticket: "T-4823", job: "Desert Ridge · parking deck", badge: "At risk", badgeClass: "bg-amber-500/15 text-amber-400", eta: "13:05" },
    { ticket: "T-4825", job: "City of Tempe · curb & gutter", badge: "Batching", badgeClass: "bg-slate-500/15 text-slate-300", eta: "13:20" },
  ];
  return (
    <VignetteFrame>
      <div className="overflow-hidden rounded-md border border-slate-800 bg-slate-900">
        {rows.map((row) => (
          <div key={row.ticket} className="flex items-center gap-2 border-b border-slate-800/60 px-2.5 py-1.5 last:border-0">
            <span className="text-xs font-medium tabular-nums text-slate-200">{row.ticket}</span>
            <span className="min-w-0 flex-1 truncate text-xs text-slate-400">{row.job}</span>
            <span className={cn("whitespace-nowrap rounded-full px-1.5 py-0.5 text-xs font-medium leading-none", row.badgeClass)}>
              {row.badge}
            </span>
            <span className="text-xs tabular-nums text-slate-400">{row.eta}</span>
          </div>
        ))}
      </div>
    </VignetteFrame>
  );
}

function CopilotVignette() {
  return (
    <VignetteFrame>
      <div className="rounded-md border border-amber-500/25 bg-slate-900 p-2.5">
        <div className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded bg-amber-500/15">
            <Sparkles className="h-3 w-3 text-amber-400" />
          </span>
          <span className="text-xs font-semibold text-slate-100">Reassign RM-209 to T-4823</span>
          <span className="ml-auto rounded-full bg-slate-800 px-1.5 py-0.5 text-xs leading-none tabular-nums text-slate-300">
            92%
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          Covers the 1:00 pour window · saves a 14-min late arrival
        </p>
        <div className="mt-2 flex gap-1.5">
          <span className="rounded bg-amber-500 px-2 py-1 text-xs font-semibold leading-none text-slate-950">Approve</span>
          <span className="rounded border border-slate-700 px-2 py-1 text-xs font-medium leading-none text-slate-300">Edit</span>
          <span className="rounded border border-slate-700 px-2 py-1 text-xs font-medium leading-none text-slate-300">Dismiss</span>
        </div>
      </div>
    </VignetteFrame>
  );
}

function FleetVignette() {
  const trucks = [
    { truck: "RM-214", progress: "w-2/3", color: "bg-emerald-400", eta: "12:42" },
    { truck: "RM-209", progress: "w-1/3", color: "bg-amber-400", eta: "13:05" },
  ];
  return (
    <VignetteFrame className="space-y-2">
      {trucks.map((t) => (
        <div key={t.truck} className="flex items-center gap-2 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-2">
          <span className="text-xs font-medium tabular-nums text-slate-200">{t.truck}</span>
          <span className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
            <span className={cn("block h-1 rounded-full", t.progress, t.color)} />
          </span>
          <span className="text-xs tabular-nums text-slate-400">{t.eta}</span>
        </div>
      ))}
    </VignetteFrame>
  );
}

function PlantVignette() {
  const silos = [
    { label: "C1", fill: "h-3/4", color: "bg-slate-500" },
    { label: "C2", fill: "h-1/2", color: "bg-slate-500" },
    { label: "FA", fill: "h-1/4", color: "bg-amber-400" },
    { label: "AGG", fill: "h-2/3", color: "bg-slate-500" },
  ];
  return (
    <VignetteFrame>
      <div className="flex items-end justify-around gap-2 rounded-md border border-slate-800 bg-slate-900 px-3 pb-2 pt-3">
        {silos.map((silo) => (
          <div key={silo.label} className="flex flex-col items-center gap-1">
            <span className="relative flex h-12 w-4 items-end overflow-hidden rounded-sm bg-slate-800">
              <span className={cn("w-full rounded-sm", silo.fill, silo.color)} />
            </span>
            <span className="text-xs text-slate-500">{silo.label}</span>
          </div>
        ))}
      </div>
    </VignetteFrame>
  );
}

function OrderFlowVignette() {
  const stages = ["Quote", "Order", "Tickets"];
  return (
    <VignetteFrame>
      <div className="flex items-center justify-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-3">
        {stages.map((stage) => (
          <span key={stage} className="flex items-center gap-1">
            <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-medium leading-none text-slate-300">
              {stage}
            </span>
            <ArrowRight className="h-3 w-3 text-slate-600" />
          </span>
        ))}
        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium leading-none text-emerald-400">
          Invoiced
        </span>
      </div>
    </VignetteFrame>
  );
}

function AnalyticsVignette() {
  const bars = ["h-5", "h-7", "h-4", "h-9", "h-6", "h-10", "h-8"];
  return (
    <VignetteFrame>
      <div className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2.5">
        <div className="flex h-10 items-end gap-1.5">
          {bars.map((h, i) => (
            <span
              key={i}
              className={cn(
                "flex-1 rounded-sm",
                h,
                i === bars.length - 2 ? "bg-amber-400" : "bg-slate-700",
              )}
            />
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">On-time by plant · this week</p>
      </div>
    </VignetteFrame>
  );
}

const features: {
  vignette: ReactNode;
  title: string;
  description: string;
  large: boolean;
}[] = [
  {
    vignette: <BoardVignette />,
    title: "Live dispatch board",
    description:
      "Batch tickets, truck status, and delivery schedules in one view. No more swivel-chairing between five systems to answer one phone call.",
    large: true,
  },
  {
    vignette: <CopilotVignette />,
    title: "Copilot",
    description:
      "Flags slipping ETAs, idle trucks, and low silos — with reasoning and a confidence score on every suggestion. Approve, edit, or dismiss in one click.",
    large: true,
  },
  {
    vignette: <FleetVignette />,
    title: "Fleet tracking & ETAs",
    description:
      "Live mixer and hauler positions with predicted ETAs — before the jobsite calls asking where the truck is.",
    large: false,
  },
  {
    vignette: <PlantVignette />,
    title: "Plant operations",
    description:
      "Silo levels, batch queue status, and material inventory across every ready-mix and asphalt plant.",
    large: false,
  },
  {
    vignette: <OrderFlowVignette />,
    title: "Quote to invoice",
    description:
      "Orders flow into tickets, tickets into billing. Nothing re-keyed, nothing dropped on the office floor.",
    large: false,
  },
  {
    vignette: <AnalyticsVignette />,
    title: "Operational analytics",
    description:
      "Utilization, on-time delivery, and shift KPIs with drill-down by plant, fleet, or product line.",
    large: false,
  },
];

export function BentoFeatures() {
  return (
    <section id="platform" className="border-t border-slate-800 bg-slate-950 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-eyebrow text-amber-400">
            Platform
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-4xl">
            Run the whole operation from one screen.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            Every truck, ticket, plant, and order — normalized into one live model,
            with intelligence layered on top.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:mt-12 md:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div
              key={f.title}
              className={cn(
                "flex h-full flex-col rounded-xl border border-slate-800 bg-slate-900/60 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-slate-700 sm:p-6",
                f.large && "md:col-span-1 lg:col-span-2",
              )}
            >
              <div className="mb-4">{f.vignette}</div>
              <h3 className="text-sm font-semibold text-white sm:text-base">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                {f.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
