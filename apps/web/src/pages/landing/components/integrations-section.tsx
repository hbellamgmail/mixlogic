import { Radio, Factory, MapPin, Receipt } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScrollReveal } from "./scroll-reveal";

const categories = [
  {
    icon: Radio,
    color: "bg-info/15 text-info",
    title: "Dispatch Systems",
    examples: "Command Alkon, Jonel, Marcotte",
  },
  {
    icon: Factory,
    color: "bg-success/15 text-success",
    title: "Batch & Plant",
    examples: "Batch control and production systems",
  },
  {
    icon: MapPin,
    color: "bg-warning/15 text-warning",
    title: "GPS & Telematics",
    examples: "Fleet tracking and telemetry providers",
  },
  {
    icon: Receipt,
    color: "bg-info/15 text-info",
    title: "Accounting & ERP",
    examples: "Financials and order management",
  },
];

export function IntegrationsSection() {
  return (
    <section className="py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary">Integrations</Badge>
          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Connects to the systems you already use
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            DispatchIQ sits on top of your existing tech stack. We integrate with
            leading dispatch, batch, GPS, and accounting platforms.
          </p>
        </ScrollReveal>

        <div className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c, i) => (
            <ScrollReveal key={c.title} delay={i * 0.1}>
              <div className="rounded-xl border bg-card p-5">
                <div className={cn("mb-3 flex h-10 w-10 items-center justify-center rounded-lg", c.color)}>
                  <c.icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold">{c.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {c.examples}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
