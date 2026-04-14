import { motion, useReducedMotion } from "framer-motion";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DEMO_URL } from "./landing-header";

function FloatingCard({
  delay,
  className,
  children,
}: {
  delay: number;
  className: string;
  children: React.ReactNode;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: delay + 0.5, ease: "easeOut" }}
    >
      <motion.div
        animate={
          prefersReducedMotion
            ? {}
            : { y: [0, -4, 0] }
        }
        transition={{
          duration: 3,
          repeat: Infinity,
          delay: delay * 0.5,
          ease: "easeInOut",
        }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function ProductMockup() {
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border/60 bg-muted/40 shadow-sm">
      {/* Dot grid background */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle, hsl(var(--border) / 0.6) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      />

      {/* Floating dashboard cards */}
      <FloatingCard
        delay={0}
        className="absolute left-[8%] top-[12%] w-[55%]"
      >
        <div className="rounded-lg border border-border/80 bg-card p-3 shadow-md">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-success" />
            <div className="h-2 w-20 rounded bg-muted-foreground/15" />
          </div>
          <div className="space-y-1.5">
            <div className="h-2 w-full rounded bg-muted-foreground/12" />
            <div className="h-2 w-4/5 rounded bg-muted-foreground/10" />
            <div className="h-2 w-3/5 rounded bg-muted-foreground/8" />
          </div>
          <div className="mt-3 flex gap-2">
            <div className="h-6 w-16 rounded bg-info/25" />
            <div className="h-6 w-16 rounded bg-muted-foreground/10" />
          </div>
        </div>
      </FloatingCard>

      <FloatingCard
        delay={0.2}
        className="absolute right-[6%] top-[8%] w-[40%]"
      >
        <div className="rounded-lg border border-border/80 bg-card p-3 shadow-md">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-info" />
            <div className="h-2 w-14 rounded bg-muted-foreground/15" />
          </div>
          <div className="flex items-end gap-1.5">
            {[40, 65, 45, 80, 55, 70, 90].map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-sm bg-info/30"
                style={{ height: `${h}%`, maxHeight: "40px" }}
              />
            ))}
          </div>
        </div>
      </FloatingCard>

      <FloatingCard
        delay={0.4}
        className="absolute bottom-[10%] left-[15%] w-[70%]"
      >
        <div className="rounded-lg border border-border/80 bg-card p-3 shadow-md">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-warning" />
              <div className="h-2 w-24 rounded bg-muted-foreground/15" />
            </div>
            <div className="h-5 w-14 rounded-full bg-warning/25" />
          </div>
          <div className="flex gap-3">
            <div className="flex-1 space-y-1">
              <div className="h-2 w-full rounded bg-muted-foreground/12" />
              <div className="h-2 w-2/3 rounded bg-muted-foreground/10" />
            </div>
            <div className="h-8 w-20 rounded bg-info/25" />
          </div>
        </div>
      </FloatingCard>
    </div>
  );
}

export function LandingHero() {
  const fadeUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
  };

  return (
    <section className="overflow-hidden bg-gradient-to-b from-info/5 via-background to-background">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:gap-12 sm:px-8 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:px-16 lg:py-28">
        {/* Text column */}
        <div>
          <motion.div {...fadeUp} transition={{ duration: 0.5, delay: 0 }}>
            <Badge variant="info" className="mb-4">
              Dispatch Operations Platform
            </Badge>
          </motion.div>

          <motion.h1
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="bg-gradient-to-r from-foreground to-info bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-4xl lg:text-5xl"
          >
            Deliver more loads. Waste fewer miles. Control every minute.
          </motion.h1>

          <motion.p
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-4 text-base text-muted-foreground sm:text-lg"
          >
            One platform that connects your dispatch, batch, GPS, and
            accounting systems. See everything, act faster, waste less.
          </motion.p>

          <motion.div
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row"
          >
            <Button size="lg" className="bg-info text-info-foreground shadow-lg shadow-info/25 hover:bg-info/90 hover:shadow-xl hover:shadow-info/30" asChild>
              <a href={DEMO_URL}>
                Book a Demo
              </a>
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() =>
                document
                  .getElementById("how-it-works")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              See How It Works
            </Button>
          </motion.div>
        </div>

        {/* Product mockup with radial glow */}
        <motion.div
          className="relative"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <div className="absolute -inset-8 rounded-full bg-info/8 blur-3xl" />
          <div className="relative">
            <ProductMockup />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
