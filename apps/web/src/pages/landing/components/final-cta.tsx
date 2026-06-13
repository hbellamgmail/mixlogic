import { Button } from "@/components/ui/button";
import { DEMO_URL } from "./landing-header";

export function FinalCta() {
  return (
    <section
      id="book-demo"
      className="relative overflow-hidden border-t border-slate-800 bg-slate-950 py-20 sm:py-28 lg:py-32"
    >
      {/* Amber glow */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: "720px",
          height: "440px",
          background: "radial-gradient(ellipse, rgb(245 158 11 / 0.12) 0%, transparent 70%)",
        }}
      />
      {/* Hairline grid texture */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgb(148 163 184 / 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgb(148 163 184 / 0.05) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 80% at 50% 50%, rgb(0 0 0), transparent)",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="bg-gradient-to-br from-white via-slate-100 to-slate-400 bg-clip-text text-3xl font-semibold tracking-tight text-transparent sm:text-4xl lg:text-5xl">
            See your operation on one screen.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-slate-400 sm:text-lg">
            Book a 30-minute walkthrough and we&rsquo;ll map DispatchIQ to your
            ready-mix, asphalt, or multi-product operation.
          </p>
          <div className="mt-9">
            <Button
              size="lg"
              className="bg-amber-500 font-semibold text-slate-950 shadow-lg shadow-amber-500/25 hover:bg-amber-400"
              asChild
            >
              <a href={DEMO_URL}>Book a demo</a>
            </Button>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            No commitment. Just a conversation with people who know dispatch.
          </p>
        </div>
      </div>
    </section>
  );
}
