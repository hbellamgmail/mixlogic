import { useEffect, useRef } from "react";
import {
  motion,
  useInView,
  useMotionValue,
  useTransform,
  animate,
} from "framer-motion";

import { ScrollReveal } from "./scroll-reveal";

/* Replace with real metrics once available */
const metrics = [
  { value: 5, suffix: "+", unit: null, label: "Systems unified into one view" },
  { value: 2, suffix: "", unit: "weeks", label: "Average time to go live" },
  { value: 24, suffix: "/7", unit: null, label: "Copilot monitoring" },
];

function CountUp({
  target,
  suffix,
  inView,
}: {
  target: number;
  suffix: string;
  inView: boolean;
}) {
  const motionValue = useMotionValue(0);
  const rounded = useTransform(motionValue, (v) => Math.round(v));
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (inView && !hasAnimated.current) {
      hasAnimated.current = true;
      animate(motionValue, target, { duration: 1.5, ease: "easeOut" });
    }
  }, [inView, motionValue, target]);

  return (
    <span className="text-5xl font-bold tracking-tight text-info sm:text-6xl">
      <motion.span>{rounded}</motion.span>
      {suffix}
    </span>
  );
}

export function MetricsCallout() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section ref={ref} className="border-y bg-muted/20 py-14 sm:py-20">
      <div className="mx-auto grid max-w-5xl gap-8 px-6 text-center sm:grid-cols-3 sm:divide-x sm:divide-border sm:gap-0 sm:px-8 lg:px-16">
        {metrics.map((m, i) => (
          <ScrollReveal key={m.label} delay={i * 0.1}>
            <div className="sm:px-8">
              <CountUp target={m.value} suffix={m.suffix} inView={isInView} />
              {m.unit && (
                <span className="ml-1 text-2xl font-semibold text-info sm:text-3xl">
                  {m.unit}
                </span>
              )}
              <p className="mt-3 text-sm text-muted-foreground">{m.label}</p>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}
