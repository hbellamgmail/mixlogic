import { Clock, TrendingDown, AlertTriangle } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScrollReveal } from "./scroll-reveal";

const problems = [
  {
    icon: Clock,
    color: "bg-warning/15 text-warning",
    title: "Hours lost to context switching",
    description:
      "Dispatchers juggle five-plus screens, radio calls, and paper tickets. Every context switch costs minutes that compound into hours every shift.",
  },
  {
    icon: TrendingDown,
    color: "bg-danger/15 text-danger",
    title: "15\u201320% excess fleet miles",
    description:
      "Without real-time optimization, trucks run half-empty or take suboptimal routes. Fuel costs eat directly into margins.",
  },
  {
    icon: AlertTriangle,
    color: "bg-danger/15 text-danger",
    title: "Reactive, never proactive",
    description:
      "Problems surface when a driver calls in or a customer complains. By then, the cascade has already started.",
  },
];

export function ProblemSection() {
  return (
    <section className="py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary">The Problem</Badge>
          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Your dispatch runs on gut instinct, stale data, and too many phone
            calls
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            Most ready-mix operations piece together information from half a
            dozen disconnected systems. The result: lost loads, wasted miles, and
            fires you only find out about when it&rsquo;s too late.
          </p>
        </ScrollReveal>

        <div className="mx-auto mt-12 grid max-w-4xl gap-6 sm:grid-cols-3">
          {problems.map((p, i) => (
            <ScrollReveal key={p.title} delay={i * 0.1}>
              <div className="rounded-xl border bg-card p-6">
                <div className={cn("mb-4 flex h-10 w-10 items-center justify-center rounded-lg", p.color)}>
                  <p.icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold">{p.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {p.description}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
