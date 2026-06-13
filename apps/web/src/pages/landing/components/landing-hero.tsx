import {
  Calculator,
  Check,
  ClipboardList,
  Factory,
  FlaskConical,
  Satellite,
  Sparkles,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DEMO_URL } from "./landing-header";

/** Dark-UI product shot rendered identically in both themes. */

type LoadStatus = "pouring" | "en-route" | "at-risk" | "batching" | "queued";

const statusStyles: Record<LoadStatus, { label: string; className: string; dot: string }> = {
  pouring: { label: "Pouring", className: "bg-emerald-500/15 text-emerald-400", dot: "bg-emerald-400" },
  "en-route": { label: "En route", className: "bg-sky-500/15 text-sky-400", dot: "bg-sky-400" },
  "at-risk": { label: "At risk", className: "bg-amber-500/15 text-amber-400", dot: "bg-amber-400" },
  batching: { label: "Batching", className: "bg-slate-500/15 text-slate-300", dot: "bg-slate-400" },
  queued: { label: "Queued", className: "bg-slate-500/10 text-slate-400", dot: "bg-slate-500" },
};

function StatusBadge({ status }: { status: LoadStatus }) {
  const s = statusStyles[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-0.5 text-xs font-medium leading-none",
        s.className,
      )}
    >
      <span className={cn("h-1 w-1 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

const loads: {
  ticket: string;
  job: string;
  truck: string;
  status: LoadStatus;
  eta: string;
}[] = [
  { ticket: "T-4818", job: "Maricopa Paving · I-10 overlay", truck: "HA-112", status: "pouring", eta: "On site" },
  { ticket: "T-4821", job: "Sunrise Homes · Phase 2 slab", truck: "RM-214", status: "en-route", eta: "12:42" },
  { ticket: "T-4823", job: "Desert Ridge · parking deck", truck: "RM-209", status: "at-risk", eta: "13:05" },
  { ticket: "T-4825", job: "City of Tempe · curb & gutter", truck: "RM-217", status: "batching", eta: "13:20" },
  { ticket: "T-4827", job: "Vistana Towers · core walls", truck: "RM-221", status: "queued", eta: "13:45" },
];

const sidebarItems = [
  { label: "Dispatch", active: true },
  { label: "Orders", active: false },
  { label: "Tickets", active: false },
  { label: "Fleet", active: false },
  { label: "Plants", active: false },
  { label: "Copilot", active: false, badge: "2" },
];

const kpis = [
  { label: "Loads today", value: "24", tone: "text-white" },
  { label: "On-time", value: "94%", tone: "text-emerald-400" },
  { label: "At risk", value: "3", tone: "text-amber-400" },
  { label: "Rolling", value: "18", tone: "text-white" },
];

function DispatchBoardMockup() {
  return (
    <div className="relative">
      {/* Glow behind the board */}
      <div className="absolute -left-10 -top-10 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />
      <div className="absolute -bottom-10 -right-6 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />

      <div className="relative overflow-hidden rounded-xl border border-slate-700/70 bg-slate-900 shadow-2xl shadow-slate-950/80">
        {/* Browser chrome */}
        <div className="flex items-center gap-1.5 border-b border-slate-800 bg-slate-950/70 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
          <span className="mx-auto w-full max-w-56 rounded-md border border-slate-800 bg-slate-900 px-3 py-1 text-center text-xs leading-none text-slate-500">
            app.dispatchiq.com/dispatch
          </span>
          <span className="w-12" aria-hidden />
        </div>

        {/* App top bar */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-2">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-amber-500">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-950" />
            </span>
            <span className="text-xs font-semibold text-slate-100">Dispatch Board</span>
            <span className="hidden text-xs text-slate-500 sm:inline">Thu, Jun 12 · Day shift</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Live
            </span>
            <span className="h-5 w-5 rounded-full bg-slate-700 ring-2 ring-slate-800" />
          </div>
        </div>

        {/* App body */}
        <div className="flex">
          {/* Sidebar */}
          <div className="hidden w-32 shrink-0 space-y-0.5 border-r border-slate-800 bg-slate-950/50 px-2 py-3 md:block">
            {sidebarItems.map((item) => (
              <div
                key={item.label}
                className={cn(
                  "flex items-center justify-between rounded-md px-2 py-1.5 text-xs",
                  item.active
                    ? "bg-slate-800 font-medium text-white"
                    : "text-slate-400",
                )}
              >
                {item.label}
                {item.badge ? (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500/20 px-1 text-xs font-semibold leading-none text-amber-400">
                    {item.badge}
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          {/* Main panel */}
          <div className="min-w-0 flex-1 space-y-2.5 bg-slate-900 p-2.5 sm:p-3">
            {/* KPI strip */}
            <div className="grid grid-cols-4 gap-2">
              {kpis.map((kpi) => (
                <div key={kpi.label} className="rounded-lg border border-slate-800 bg-slate-950/50 px-2 py-1.5 sm:px-2.5">
                  <p className="truncate text-xs text-slate-500">{kpi.label}</p>
                  <p className={cn("text-sm font-semibold tabular-nums", kpi.tone)}>
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Active loads table */}
            <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950/50">
              <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
                <span className="text-xs font-medium text-slate-200">Active loads</span>
                <span className="rounded-full border border-slate-800 px-2 py-0.5 text-xs leading-none text-slate-500">
                  Plant 2 · Mesa
                </span>
              </div>
              <div>
                {loads.map((load) => (
                  <div
                    key={load.ticket}
                    className="grid grid-cols-12 items-center gap-2 border-b border-slate-800/60 px-3 py-1.5 last:border-0"
                  >
                    <span className="col-span-3 whitespace-nowrap text-xs font-medium tabular-nums text-slate-200 sm:col-span-2">
                      {load.ticket}
                    </span>
                    <span className="col-span-5 truncate text-xs text-slate-400 sm:col-span-4">{load.job}</span>
                    <span className="col-span-2 hidden text-xs tabular-nums text-slate-400 sm:inline">
                      {load.truck}
                    </span>
                    <span className="col-span-4 sm:col-span-2">
                      <StatusBadge status={load.status} />
                    </span>
                    <span className="hidden text-right text-xs tabular-nums text-slate-400 sm:col-span-2 sm:inline">
                      {load.eta}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Copilot suggestion — overlaps the board edge */}
      <div className="absolute -bottom-10 right-2 w-64 rounded-xl border border-amber-500/30 bg-slate-900 p-3 shadow-xl shadow-amber-500/10 sm:-right-4 sm:w-72">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/15">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          </span>
          <span className="text-xs font-semibold text-slate-100">Copilot suggestion</span>
          <span className="ml-auto rounded-full bg-slate-800 px-2 py-0.5 text-xs leading-none tabular-nums text-slate-300">
            92% conf
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          T-4823 is tracking 14 min late for the 1:00 pour. RM-209 returns to Plant 2 at
          12:30 — reassigning it covers the window.
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <span className="inline-flex h-7 items-center rounded-md bg-amber-500 px-3 text-xs font-semibold text-slate-950">
            Approve
          </span>
          <span className="inline-flex h-7 items-center rounded-md border border-slate-700 px-3 text-xs font-medium text-slate-300">
            Dismiss
          </span>
          <span className="ml-auto text-xs text-slate-500">Why?</span>
        </div>
      </div>
    </div>
  );
}

const integrations = [
  { icon: ClipboardList, label: "Dispatch & ticketing" },
  { icon: Factory, label: "Batch controls" },
  { icon: Satellite, label: "GPS & telematics" },
  { icon: Users, label: "CRM & quoting" },
  { icon: FlaskConical, label: "QC & mix design" },
  { icon: Calculator, label: "Accounting" },
];

const reassurances = ["No rip-and-replace", "Read-first integration", "Live in weeks"];

export function LandingHero() {
  return (
    <section id="hero" className="relative overflow-hidden bg-slate-950">
      {/* Hairline grid texture */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgb(148 163 184 / 0.07) 1px, transparent 1px), linear-gradient(to bottom, rgb(148 163 184 / 0.07) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 80% 70% at 50% 0%, rgb(0 0 0), transparent)",
        }}
      />
      {/* Amber halo at the top */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: "880px",
          height: "480px",
          background: "radial-gradient(ellipse, rgb(245 158 11 / 0.14) 0%, transparent 65%)",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-5 pb-14 pt-14 sm:px-8 sm:pt-20 lg:px-16 lg:pt-28">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Text column */}
          <div className="duration-700 animate-in fade-in slide-in-from-bottom-3 lg:col-span-5">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-1 text-xs font-medium text-slate-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                Built for ready-mix &amp; asphalt producers
              </span>
            </div>

            <h1 className="mt-6 bg-gradient-to-br from-white via-slate-100 to-slate-400 bg-clip-text text-4xl font-semibold leading-tight tracking-tight text-transparent sm:text-5xl lg:text-6xl">
              Every truck. Every load. Every plant. One screen.
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              DispatchIQ sits on top of your dispatch, batch, GPS, and accounting systems
              and turns them into one live operating picture — with a copilot that flags
              problems before they reach the jobsite.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                size="lg"
                className="bg-amber-500 font-semibold text-slate-950 shadow-lg shadow-amber-500/25 hover:bg-amber-400"
                asChild
              >
                <a href={DEMO_URL}>Book a demo</a>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-slate-700 bg-slate-900/50 text-slate-200 hover:bg-slate-800 hover:text-white"
                onClick={() => {
                  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                  document
                    .getElementById("platform")
                    ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
                }}
              >
                See the platform
              </Button>
            </div>

            <ul className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
              {reassurances.map((item) => (
                <li key={item} className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Product mockup */}
          <div className="relative mb-8 duration-1000 animate-in fade-in lg:col-span-7">
            <DispatchBoardMockup />
          </div>
        </div>

        {/* Integration strip */}
        <div className="mt-16 border-t border-slate-800 pt-8 sm:mt-20">
          <p className="text-center font-mono text-xs font-semibold uppercase tracking-eyebrow text-slate-500">
            Plugs into the systems you already run
          </p>
          <ul className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            {integrations.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/80 px-3.5 py-1.5 text-xs font-medium text-slate-300"
              >
                <Icon className="h-3.5 w-3.5 text-slate-500" />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
