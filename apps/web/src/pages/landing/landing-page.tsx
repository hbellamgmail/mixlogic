import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LandingHeader } from "./components/landing-header";
import { LandingHero } from "./components/landing-hero";
import { BentoFeatures } from "./components/bento-features";
import { HowItWorks } from "./components/how-it-works";
import { MetricsCallout } from "./components/metrics-callout";
import { FinalCta } from "./components/final-cta";
import { LandingFooter } from "./components/landing-footer";
import { DEMO_URL } from "./components/landing-header";

const errorMessages: Record<string, string> = {
  not_invited:
    "Your account has not been set up yet. Please contact your administrator for access.",
  no_active_membership:
    "Your account authenticated, but it does not have an active tenant membership.",
  revoked_or_suspended:
    "Your tenant access is suspended or revoked. Contact your administrator.",
  session_expired:
    "Your session expired or became invalid. Sign in again to continue.",
};

function StickyDemoPill() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    function handleScroll() {
      const heroBottom = document.querySelector("section")?.getBoundingClientRect().bottom ?? 0;
      const ctaSection = document.getElementById("book-demo");
      const ctaTop = ctaSection?.getBoundingClientRect().top ?? Infinity;
      const windowHeight = window.innerHeight;

      // Show after scrolling past hero, hide when final CTA is visible
      setShow(heroBottom < 0 && ctaTop > windowHeight);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.3 }}
        >
          <Button
            size="sm"
            className="rounded-full bg-slate-800 text-white shadow-lg shadow-slate-800/30 hover:bg-slate-700 hover:shadow-xl hover:shadow-slate-800/40 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-slate-300"
            asChild
          >
            <a href={DEMO_URL} className="flex items-center gap-1.5 px-5">
              Book a Demo
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function LandingPage() {
  const [searchParams] = useSearchParams();
  const error = searchParams.get("error");
  const errorMessage = error ? errorMessages[error] : null;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <LandingHeader />

      {errorMessage && (
        <div className="border-b border-destructive/20 bg-destructive/10 px-6 py-3 text-center text-sm text-destructive">
          {errorMessage}
        </div>
      )}

      <main className="flex-1">
        <LandingHero />
        <BentoFeatures />
        <HowItWorks />
        <MetricsCallout />
        <FinalCta />
      </main>

      <LandingFooter />
      <StickyDemoPill />
    </div>
  );
}
