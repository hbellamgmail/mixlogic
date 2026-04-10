import { useSearchParams } from "react-router-dom";

import { LandingHeader } from "./components/landing-header";
import { LandingHero } from "./components/landing-hero";
import { BentoFeatures } from "./components/bento-features";
import { HowItWorks } from "./components/how-it-works";
import { MetricsCallout } from "./components/metrics-callout";
import { FinalCta } from "./components/final-cta";
import { LandingFooter } from "./components/landing-footer";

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
    </div>
  );
}
