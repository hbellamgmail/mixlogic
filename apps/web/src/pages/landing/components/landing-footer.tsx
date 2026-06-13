import { BrandMark } from "@/components/brand-mark";
import { DEMO_URL } from "./landing-header";

const footerLinks = {
  Product: [
    { label: "Platform", href: "#platform", soon: false },
    { label: "How It Works", href: "#how-it-works", soon: false },
    { label: "Security", href: "#security", soon: false },
    { label: "Request Demo", href: DEMO_URL, soon: false },
  ],
  Company: [
    { label: "About", href: "#", soon: true },
    { label: "Contact", href: "mailto:hello@dispatchiq.com", soon: false },
  ],
  Legal: [
    { label: "Privacy", href: "#", soon: true },
    { label: "Terms", href: "#", soon: true },
  ],
};

export function LandingFooter() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12 lg:px-16">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2">
              <BrandMark className="h-7 w-7" tone="dark" />
              <span className="text-sm font-semibold text-white">
                Dispatch<span className="text-amber-400">IQ</span>
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              AI-native dispatch intelligence for ready-mix and asphalt operations.
            </p>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h4 className="font-mono text-xs font-semibold uppercase tracking-eyebrow text-slate-500">
                {title}
              </h4>
              <ul className="mt-3 space-y-2">
                {links.map((link) => (
                  <li key={link.label}>
                    {link.soon ? (
                      <span
                        className="cursor-default text-sm text-slate-600"
                        title="Coming soon"
                      >
                        {link.label}
                        <span className="ml-1.5 text-xs uppercase tracking-wider">
                          Soon
                        </span>
                      </span>
                    ) : (
                      <a
                        href={link.href}
                        className="text-sm text-slate-400 transition-colors hover:text-white"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-slate-800 pt-6 text-xs text-slate-500">
          &copy; {new Date().getFullYear()} DispatchIQ. Built for ready-mix
          and asphalt operations teams.
        </div>
      </div>
    </footer>
  );
}
