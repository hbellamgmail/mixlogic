import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { ScrollReveal } from "./scroll-reveal";
import {
  ConnectIllustration,
  ConfigureIllustration,
  CommandIllustration,
} from "./illustrations";

const steps: {
  illustration: ReactNode;
  title: string;
  description: string;
}[] = [
  {
    illustration: <ConnectIllustration className="h-16 w-16" />,
    title: "Connect",
    description:
      "We plug into your existing dispatch, batch, GPS, and accounting systems. No rip-and-replace required.",
  },
  {
    illustration: <ConfigureIllustration className="h-16 w-16" />,
    title: "Configure",
    description:
      "Set your plants, fleet, routes, and business rules. Our team handles onboarding and training.",
  },
  {
    illustration: <CommandIllustration className="h-16 w-16" />,
    title: "Command",
    description:
      "Get a unified operations view with AI copilot suggestions from day one. See value in your first shift.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-14 sm:py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary">How It Works</Badge>
          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Live in weeks, not months
          </h2>
        </ScrollReveal>

        <div className="relative mt-14 grid gap-8 md:grid-cols-3 md:gap-12">
          {/* Dashed connecting line (desktop only) */}
          <div className="absolute left-0 right-0 top-[3.5rem] hidden border-t-2 border-dashed border-border md:block" />

          {steps.map((s, i) => (
            <ScrollReveal key={s.title} delay={i * 0.15}>
              <div className="relative text-center">
                <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border bg-card shadow-landing-card">
                  {s.illustration}
                </div>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {s.description}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
