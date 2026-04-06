import { useSearchParams } from "react-router-dom";
import { ArrowRight, Truck, Factory, BarChart3, Shield } from "lucide-react";

export function LandingPage() {
  const [searchParams] = useSearchParams();
  const error = searchParams.get("error");

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header */}
      <header className="flex items-center justify-between border-b px-6 py-4">
        <div className="flex items-center gap-2">
          <img src="/dispatchiq-logo.png" alt="DispatchIQ" className="h-8 w-8 rounded-lg" />
          <span className="text-lg font-semibold tracking-tight">DispatchIQ</span>
        </div>
        <a
          href={`/auth/login`}
          className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90"
        >
          Sign In <ArrowRight className="h-4 w-4" />
        </a>
      </header>

      {/* Error banner */}
      {error === "not_invited" && (
        <div className="border-b border-destructive/20 bg-destructive/10 px-6 py-3 text-center text-sm text-destructive">
          Your account has not been set up yet. Please contact your administrator for access.
        </div>
      )}
      {error === "no_active_membership" && (
        <div className="border-b border-destructive/20 bg-destructive/10 px-6 py-3 text-center text-sm text-destructive">
          Your account authenticated, but it does not have an active tenant membership.
        </div>
      )}
      {error === "revoked_or_suspended" && (
        <div className="border-b border-destructive/20 bg-destructive/10 px-6 py-3 text-center text-sm text-destructive">
          Your tenant access is suspended or revoked. Contact your administrator.
        </div>
      )}
      {error === "session_expired" && (
        <div className="border-b border-destructive/20 bg-destructive/10 px-6 py-3 text-center text-sm text-destructive">
          Your session expired or became invalid. Sign in again to continue.
        </div>
      )}

      {/* Hero */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Dispatch intelligence for ready-mix concrete
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            AI-native operations platform that sits on top of your dispatch, batch, GPS, and
            accounting systems. One unified view. Actionable copilot suggestions. Zero guesswork.
          </p>
          <div className="mt-8">
            <a
              href={`/auth/login`}
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-6 py-3 text-base font-medium text-background transition-opacity hover:opacity-90"
            >
              Sign In to Your Account <ArrowRight className="h-5 w-5" />
            </a>
          </div>
        </div>

        {/* Feature grid */}
        <div className="mx-auto mt-20 grid max-w-4xl gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard
            icon={<Truck className="h-5 w-5" />}
            title="Fleet & Dispatch"
            description="Real-time truck tracking, ETA predictions, and exception alerts."
          />
          <FeatureCard
            icon={<Factory className="h-5 w-5" />}
            title="Plant Operations"
            description="Batch queue management, silo levels, and production monitoring."
          />
          <FeatureCard
            icon={<BarChart3 className="h-5 w-5" />}
            title="AI Copilot"
            description="Automated suggestions for re-sequencing, diverting, and scheduling."
          />
          <FeatureCard
            icon={<Shield className="h-5 w-5" />}
            title="Enterprise Ready"
            description="Role-based access, audit logs, and multi-tenant isolation."
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t px-6 py-4 text-center text-xs text-muted-foreground">
        DispatchIQ &mdash; Built for concrete operations teams
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="rounded-lg border p-5">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md bg-muted">
        {icon}
      </div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}
