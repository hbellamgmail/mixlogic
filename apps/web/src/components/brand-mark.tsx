/**
 * DispatchIQ brand mark — a dispatch route climbing from an origin node to a
 * glowing destination node. Inline SVG so it stays crisp at every size and
 * needs no asset round-trips.
 *
 * The mark is theme-aware: a white "light badge" (slate edge, deeper amber
 * destination) on light surfaces, and the original dark slate tile in dark
 * mode. Colors resolve from the `--brand-*` tokens in `theme/tokens.css`,
 * which flip with the `.dark` class. Surfaces that stay dark regardless of the
 * active theme — the marketing landing page — pass `tone="dark"` to pin the
 * dark tile via the `.brand-on-dark` class. The amber route is identical in
 * both themes, so it stays inline.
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
          <stop offset="0" stopColor="rgb(245 158 11)" />
          <stop offset="1" stopColor="rgb(251 191 36)" />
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
