import { DEMO_URL } from "./landing-header";

const footerLinks = {
  Product: [
    { label: "Platform", href: "#platform", soon: false },
    { label: "How It Works", href: "#how-it-works", soon: false },
    { label: "Integrations", href: "#platform", soon: false },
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
    <footer className="border-t bg-gradient-to-b from-muted/30 to-background">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12 lg:px-16">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2">
              <img
                src="/dispatchiq-logo.png"
                alt="DispatchIQ"
                className="h-7 w-7 rounded-md"
              />
              <span className="text-sm font-semibold">DispatchIQ</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              AI-native dispatch intelligence for ready-mix and asphalt operations.
            </p>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h4 className="text-xs font-semibold uppercase tracking-eyebrow text-muted-foreground">
                {title}
              </h4>
              <ul className="mt-3 space-y-2">
                {links.map((link) => (
                  <li key={link.label}>
                    {link.soon ? (
                      <span
                        className="cursor-default text-sm text-muted-foreground/50"
                        title="Coming soon"
                      >
                        {link.label}
                        <span className="ml-1.5 text-[10px] uppercase tracking-wider">
                          Soon
                        </span>
                      </span>
                    ) : (
                      <a
                        href={link.href}
                        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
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

        <div className="mt-10 border-t pt-6 text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} DispatchIQ. Built for ready-mix
          and asphalt operations teams.
        </div>
      </div>
    </footer>
  );
}
