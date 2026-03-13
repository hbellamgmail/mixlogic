import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import type { QuickLinkViewModel } from "@dcop/types";

export function QuickLinksPanel({ links }: { links: QuickLinkViewModel[] }) {
  return (
    <div className="space-y-3">
      {links.map((link) => (
        <Link
          key={link.id}
          className="block rounded-lg border bg-card p-4 transition-colors hover:bg-muted/40"
          to={link.href}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-medium text-foreground">{link.label}</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{link.description}</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </div>
        </Link>
      ))}
    </div>
  );
}
