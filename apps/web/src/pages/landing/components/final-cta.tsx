import { Button } from "@/components/ui/button";
import { ScrollReveal } from "./scroll-reveal";
import { DEMO_URL } from "./landing-header";

export function FinalCta() {
  return (
    <section id="book-demo" className="bg-gradient-to-b from-background via-info/5 to-info/10 py-14 sm:py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <ScrollReveal>
          <div className="mx-auto max-w-3xl rounded-2xl border bg-card p-8 text-center shadow-landing-card sm:p-14">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to see what dispatch intelligence looks like?
            </h2>
            <p className="mt-4 text-base text-muted-foreground">
              Book a 30-minute demo and we&rsquo;ll show you how DispatchIQ
              works with your specific operation.
            </p>
            <div className="mt-8">
              <Button size="lg" className="bg-info text-info-foreground shadow-lg shadow-info/25 hover:bg-info/90 hover:shadow-xl hover:shadow-info/30" asChild>
                <a href={DEMO_URL}>
                  Book a Demo
                </a>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              No commitment. No credit card. Just a conversation.
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
