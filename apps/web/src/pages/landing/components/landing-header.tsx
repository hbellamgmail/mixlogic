import { useState } from "react";
import { Menu } from "lucide-react";

import { BrandMark } from "@/components/brand-mark";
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
  { label: "Security", href: "#security" },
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
    <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 sm:px-8 lg:px-16">
        {/* Logo */}
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-8 w-8" tone="dark" />
          <div>
            <span className="text-lg font-semibold tracking-tight text-white">
              Dispatch<span className="text-amber-400">IQ</span>
            </span>
            <span className="ml-2 hidden text-xs font-medium tracking-wide text-slate-500 lg:inline">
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
              className="text-sm font-medium text-slate-400 transition-colors hover:text-white"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Right CTAs */}
        <div className="flex items-center gap-3">
          <a
            href="/auth/login"
            className="hidden text-sm font-medium text-slate-400 transition-colors hover:text-white sm:inline"
          >
            Sign In
          </a>
          <Button
            size="sm"
            className="hidden bg-amber-500 font-semibold text-slate-950 shadow-md shadow-amber-500/20 hover:bg-amber-400 sm:inline-flex"
            asChild
          >
            <a href={DEMO_URL}>Request Demo</a>
          </Button>

          {/* Mobile hamburger */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-slate-300 hover:bg-slate-800 hover:text-white md:hidden"
              >
                <Menu className="h-5 w-5" />
                <span className="sr-only">Open menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 border-slate-800 bg-slate-950 text-slate-200">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2 text-white">
                  <BrandMark className="h-6 w-6" tone="dark" />
                  <span>
                    Dispatch<span className="text-amber-400">IQ</span>
                  </span>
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
                    className="rounded-md px-3 py-2 text-left text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                  >
                    {link.label}
                  </button>
                ))}
                <hr className="my-3 border-slate-800" />
                <a
                  href="/auth/login"
                  className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                >
                  Sign In
                </a>
                <Button
                  size="sm"
                  className="mt-2 bg-amber-500 font-semibold text-slate-950 hover:bg-amber-400"
                  asChild
                >
                  <a href={DEMO_URL}>Request Demo</a>
                </Button>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
