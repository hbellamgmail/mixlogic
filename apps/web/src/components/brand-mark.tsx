/**
 * DispatchIQ brand mark — a dispatch route climbing from an origin node to a
 * glowing destination node. Inline SVG so it stays crisp at every size and
 * needs no asset round-trips.
 *
 * The mark is theme-aware: a white "light badge" (slate edge) on light
 * surfaces, and the dark slate tile in dark mode. The dispatch route and its
 * destination glow steel blue to match the app's `--primary` accent. All
 * colors resolve from the `--brand-*` tokens in `theme/tokens.css`, which flip
 * with the `.dark` class — including the route gradient, whose shades are
 * tuned per surface (deeper on the white badge, brighter on the dark tile) for
 * contrast. Surfaces that stay dark regardless of the active theme — the
 * marketing landing page — pass `tone="dark"` to pin the dark tile via the
 * `.brand-on-dark` class.
 */
export function BrandMark({
  className,
  tone = "auto",
}: {
  className?: string;
  tone?: "auto" | "dark";
}) {
  const classes = [className, tone === "dark" ? "brand-on-dark" : null]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      viewBox="0 0 32 32"
      className={classes || undefined}
      role="img"
      aria-label="DispatchIQ"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="dq-route"
          x1="9"
          y1="23"
          x2="23.5"
          y2="11"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" style={{ stopColor: "var(--brand-route-from)" }} />
          <stop offset="1" style={{ stopColor: "var(--brand-route-to)" }} />
        </linearGradient>
      </defs>

      {/* Tile */}
      <rect width="32" height="32" rx="7" fill="var(--brand-tile)" />
      <rect
        x="0.5"
        y="0.5"
        width="31"
        height="31"
        rx="6.5"
        fill="none"
        stroke="var(--brand-tile-border)"
      />

      {/* Route */}
      <path
        d="M 9 23 L 14.5 23 Q 16.5 23 16.5 21 L 16.5 13 Q 16.5 11 18.5 11 L 21.5 11"
        fill="none"
        stroke="url(#dq-route)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Origin node */}
      <circle cx="9" cy="23" r="2.2" fill="var(--brand-origin)" />

      {/* Destination node with halo */}
      <circle cx="23.5" cy="11" r="4.8" fill="var(--brand-dest-halo)" />
      <circle cx="23.5" cy="11" r="2.5" fill="var(--brand-dest)" />
    </svg>
  );
}
