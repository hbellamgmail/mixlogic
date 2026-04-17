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
            : { y: [0, -3, 0] }
        }
        transition={{
          duration: 4,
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
    <div className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-lg dark:border-slate-700 dark:bg-slate-900">
      {/* Browser chrome */}
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-4 py-2.5 dark:border-slate-700 dark:bg-slate-800">
        <div className="flex gap-1.5">
          <div className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          <div className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          <div className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>
        <div className="ml-3 flex-1 rounded-md bg-white/60 px-3 py-1 dark:bg-slate-700/60">
          <div className="h-2 w-32 rounded bg-slate-200 dark:bg-slate-600" />
        </div>
      </div>

      {/* Dashboard content area */}
      <div className="relative aspect-[16/10] bg-white/80 p-3 dark:bg-slate-900/80 sm:p-4">
        {/* Top bar — sidebar + header simulation */}
        <div className="relative flex gap-3">
          {/* Mini sidebar */}
          <div className="hidden w-[22%] space-y-2 rounded-lg border border-slate-200 bg-white/80 p-2.5 dark:border-slate-700 dark:bg-slate-800/80 sm:block">
            <div className="flex items-center gap-1.5">
              <div className="h-2 w-2 rounded bg-slate-400" />
              <div className="h-1.5 w-12 rounded bg-slate-200 dark:bg-slate-600" />
            </div>
            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded bg-slate-800/10 dark:bg-slate-500/20" />
              <div className="h-1.5 w-4/5 rounded bg-slate-200 dark:bg-slate-600" />
              <div className="h-1.5 w-3/5 rounded bg-slate-200 dark:bg-slate-600" />
              <div className="h-1.5 w-4/5 rounded bg-slate-200 dark:bg-slate-600" />
            </div>
          </div>

          {/* Main content area */}
          <div className="flex-1 space-y-3">
            {/* Header row */}
            <div className="flex items-center justify-between">
              <div className="h-2 w-24 rounded bg-slate-200 dark:bg-slate-600" />
              <div className="flex gap-1.5">
                <div className="h-4 w-10 rounded bg-slate-100 dark:bg-slate-700" />
                <div className="h-4 w-10 rounded bg-slate-100 dark:bg-slate-700" />
              </div>
            </div>

            {/* Dashboard cards row */}
            <div className="grid grid-cols-3 gap-2">
              <FloatingCard delay={0} className="">
                <div className="rounded-lg border border-slate-200 bg-white/90 p-2 shadow-sm dark:border-slate-700 dark:bg-slate-800/90">
                  <div className="mb-1.5 flex items-center gap-1">
                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <div className="h-1 w-10 rounded bg-slate-200 dark:bg-slate-600" />
                  </div>
                  <div className="text-[10px] font-bold text-slate-700 dark:text-slate-300 sm:text-xs">12 Active</div>
                  <div className="mt-1 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-700">
                    <div className="h-1 w-3/4 rounded-full bg-emerald-500/40" />
                  </div>
                </div>
              </FloatingCard>

              <FloatingCard delay={0.15} className="">
                <div className="rounded-lg border border-slate-200 bg-white/90 p-2 shadow-sm dark:border-slate-700 dark:bg-slate-800/90">
                  <div className="mb-1.5 flex items-center gap-1">
                    <div className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    <div className="h-1 w-10 rounded bg-slate-200 dark:bg-slate-600" />
                  </div>
                  <div className="text-[10px] font-bold text-slate-700 dark:text-slate-300 sm:text-xs">3 Alerts</div>
                  <div className="mt-1 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-700">
                    <div className="h-1 w-1/3 rounded-full bg-amber-500/40" />
                  </div>
                </div>
              </FloatingCard>

              <FloatingCard delay={0.3} className="">
                <div className="rounded-lg border border-slate-200 bg-white/90 p-2 shadow-sm dark:border-slate-700 dark:bg-slate-800/90">
                  <div className="mb-1.5 flex items-center gap-1">
                    <div className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                    <div className="h-1 w-10 rounded bg-slate-200 dark:bg-slate-600" />
                  </div>
                  <div className="text-[10px] font-bold text-slate-700 dark:text-slate-300 sm:text-xs">8 Queued</div>
                  <div className="mt-1 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-700">
                    <div className="h-1 w-2/3 rounded-full bg-slate-400/40" />
                  </div>
                </div>
              </FloatingCard>
            </div>

            {/* Table simulation */}
            <FloatingCard delay={0.45} className="">
              <div className="rounded-lg border border-slate-200 bg-white/90 p-2 shadow-sm dark:border-slate-700 dark:bg-slate-800/90">
                <div className="mb-2 flex items-center gap-2">
                  <div className="h-1.5 w-16 rounded bg-slate-200 dark:bg-slate-600" />
                  <div className="ml-auto h-3 w-14 rounded bg-slate-100 dark:bg-slate-700" />
                </div>
                <div className="space-y-1.5">
                  {[
                    { status: "bg-emerald-500", w: "w-full" },
                    { status: "bg-amber-500", w: "w-4/5" },
                    { status: "bg-slate-400", w: "w-3/5" },
                    { status: "bg-emerald-500", w: "w-full" },
                  ].map((row, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className={`h-1.5 w-1.5 rounded-full ${row.status}`} />
                      <div className={`h-1.5 ${row.w} rounded bg-slate-100 dark:bg-slate-700`} />
                      <div className="h-1.5 w-8 rounded bg-slate-100 dark:bg-slate-700" />
                    </div>
                  ))}
                </div>
              </div>
            </FloatingCard>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingHero() {
  const fadeUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
  };

  return (
    <section id="hero" className="overflow-hidden bg-gradient-to-b from-slate-50 via-background to-background dark:from-slate-900/50">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:gap-12 sm:px-8 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:px-16 lg:py-28">
        {/* Text column */}
        <div>
          <motion.div {...fadeUp} transition={{ duration: 0.5, delay: 0 }}>
            <Badge variant="secondary" className="mb-4 border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
              Ready-Mix &middot; Asphalt &middot; Dispatch Intelligence
            </Badge>
          </motion.div>

          <motion.h1
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl"
          >
            One platform for every truck, every load, every&nbsp;plant.
          </motion.h1>

          <motion.p
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            DispatchIQ unifies your dispatch, batch, GPS, and accounting
            systems&mdash;whether you run ready-mix, asphalt, or both. Track
            every pour window, every batch ticket, every haul, from one&nbsp;screen.
          </motion.p>

          <motion.div
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row"
          >
            <Button size="lg" className="bg-slate-800 text-white shadow-lg shadow-slate-800/20 hover:bg-slate-700 hover:shadow-xl hover:shadow-slate-800/25 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-slate-300" asChild>
              <a href={DEMO_URL}>
                Book a Demo
              </a>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300"
              onClick={() => {
                const reduceMotion = window.matchMedia(
                  "(prefers-reduced-motion: reduce)",
                ).matches;
                document
                  .getElementById("how-it-works")
                  ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
              }}
            >
              See How It Works
            </Button>
          </motion.div>
        </div>

        {/* Product mockup */}
        <motion.div
          className="relative"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <div className="absolute -inset-8 rounded-3xl bg-slate-200/40 blur-3xl dark:bg-slate-700/20" />
          <div className="relative">
            <ProductMockup />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
