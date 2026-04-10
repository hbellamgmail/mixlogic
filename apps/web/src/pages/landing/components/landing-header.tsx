import { Button } from "@/components/ui/button";

/** Swap this to your Calendly or HubSpot meetings link when ready */
export const DEMO_URL = "https://calendly.com/dispatchiq/demo";

const navLinks = [
  { label: "Platform", href: "#platform" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Pricing", href: "#book-demo" },
];

function scrollTo(href: string) {
  const id = href.replace("#", "");
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 sm:px-8 lg:px-16">
        {/* Logo */}
        <div className="flex items-center gap-2">
          <img
            src="/dispatchiq-logo.png"
            alt="DispatchIQ"
            className="h-8 w-8 rounded-lg"
          />
          <span className="text-lg font-semibold tracking-tight">
            DispatchIQ
          </span>
        </div>

        {/* Center nav */}
        <nav className="hidden items-center gap-8 md:flex">
          {navLinks.map((link) => (
            <button
              key={link.label}
              type="button"
              onClick={() => scrollTo(link.href)}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Right CTAs */}
        <div className="flex items-center gap-3">
          <a
            href="/auth/login"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Sign In
          </a>
          <Button size="sm" className="bg-info text-info-foreground shadow-md shadow-info/20 hover:bg-info/90 hover:shadow-lg hover:shadow-info/25" asChild>
            <a href={DEMO_URL}>
              Request Demo
            </a>
          </Button>
        </div>
      </div>
    </header>
  );
}
