import { useState } from "react";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

/** Swap this to your Calendly or HubSpot meetings link when ready */
export const DEMO_URL = "https://calendly.com/dispatchiq/demo";

const navLinks = [
  { label: "Platform", href: "#platform" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Get Started", href: "#book-demo" },
];

function scrollTo(href: string) {
  const id = href.replace("#", "");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
}

export function LandingHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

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
          <div>
            <span className="text-lg font-semibold tracking-tight">
              DispatchIQ
            </span>
            <span className="ml-2 hidden text-[11px] font-medium tracking-wide text-muted-foreground/70 lg:inline">
              Dispatch Intelligence
            </span>
          </div>
        </div>

        {/* Center nav (desktop) */}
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
            className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            Sign In
          </a>
          <Button size="sm" className="hidden bg-slate-800 text-white shadow-md shadow-slate-800/20 hover:bg-slate-700 hover:shadow-lg hover:shadow-slate-800/25 sm:inline-flex" asChild>
            <a href={DEMO_URL}>
              Request Demo
            </a>
          </Button>

          {/* Mobile hamburger */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Open menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <img
                    src="/dispatchiq-logo.png"
                    alt="DispatchIQ"
                    className="h-6 w-6 rounded-md"
                  />
                  DispatchIQ
                </SheetTitle>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-1">
                {navLinks.map((link) => (
                  <button
                    key={link.label}
                    type="button"
                    onClick={() => {
                      scrollTo(link.href);
                      setMobileOpen(false);
                    }}
                    className="rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {link.label}
                  </button>
                ))}
                <hr className="my-3" />
                <a
                  href="/auth/login"
                  className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  Sign In
                </a>
                <Button size="sm" className="mt-2 bg-slate-800 text-white shadow-md shadow-slate-800/20 hover:bg-slate-700" asChild>
                  <a href={DEMO_URL}>
                    Request Demo
                  </a>
                </Button>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
