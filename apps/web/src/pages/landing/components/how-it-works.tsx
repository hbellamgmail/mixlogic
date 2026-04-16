import type { ReactNode } from "react";
import { useRef } from "react";
import { motion, useInView } from "framer-motion";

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
  step: number;
}[] = [
  {
    illustration: <ConnectIllustration className="h-16 w-16" />,
    title: "Connect",
    description:
      "We plug into your existing dispatch, batch, GPS, and accounting systems. No rip-and-replace required.",
    step: 1,
  },
  {
    illustration: <ConfigureIllustration className="h-16 w-16" />,
    title: "Configure",
    description:
      "Set your plants, fleet, routes, and business rules. Our team handles onboarding and training.",
    step: 2,
  },
  {
    illustration: <CommandIllustration className="h-16 w-16" />,
    title: "Command",
    description:
      "Get a unified operations view with AI copilot suggestions from day one. See value in your first shift.",
    step: 3,
  },
];

export function HowItWorks() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: "-100px" });

  return (
    <section id="how-it-works" className="py-14 sm:py-20 lg:py-28" ref={sectionRef}>
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary" className="border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            How It Works
          </Badge>
          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Live in weeks, not months
          </h2>
        </ScrollReveal>

        <div className="relative mt-14 grid gap-8 md:grid-cols-3 md:gap-12">
          {/* Connecting line (desktop only) — animated draw */}
          <div className="absolute left-0 right-0 top-[2.5rem] hidden md:block">
            <motion.div
              className="mx-auto h-px w-[70%] bg-slate-300 dark:bg-slate-600"
              initial={{ scaleX: 0 }}
              animate={isInView ? { scaleX: 1 } : { scaleX: 0 }}
              transition={{ duration: 1, delay: 0.3, ease: "easeOut" }}
            />
          </div>

          {steps.map((s, i) => (
            <ScrollReveal key={s.title} delay={i * 0.15}>
              <div className="relative text-center">
                <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border border-slate-200 bg-card shadow-landing-card dark:border-slate-700">
                  {s.illustration}
                  {/* Step number badge */}
                  <div className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-white shadow-md dark:bg-slate-200 dark:text-slate-900">
                    {s.step}
                  </div>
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
