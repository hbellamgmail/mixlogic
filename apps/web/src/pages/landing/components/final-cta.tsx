import { Button } from "@/components/ui/button";
import { ScrollReveal } from "./scroll-reveal";
import { DEMO_URL } from "./landing-header";

export function FinalCta() {
  return (
    <section
      id="book-demo"
      className="relative overflow-hidden bg-slate-900 py-20 sm:py-28 lg:py-36"
    >
      {/* Subtle radial glow */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: "600px",
          height: "400px",
          background: "radial-gradient(ellipse, rgb(148 163 184 / 0.06) 0%, transparent 70%)",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <ScrollReveal>
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Ready to see what dispatch intelligence looks like?
            </h2>
            <p className="mt-6 text-base leading-relaxed text-slate-400 sm:text-lg">
              Book a 30-minute demo and we&rsquo;ll show you how DispatchIQ
              works with your ready-mix, asphalt, or multi-product operation.
            </p>
            <div className="mt-10">
              <Button
                size="lg"
                className="bg-white text-slate-900 shadow-lg shadow-white/10 hover:bg-slate-100 hover:shadow-xl"
                asChild
              >
                <a href={DEMO_URL}>
                  Book a Demo
                </a>
              </Button>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              No commitment. No credit card. Just a conversation.
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
