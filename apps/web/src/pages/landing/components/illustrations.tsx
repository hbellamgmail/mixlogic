/**
 * Custom SVG illustrations for the landing page.
 * Each illustration is a small, purpose-built visual that represents
 * a specific feature — not a generic icon.
 */

interface IllustrationProps {
  className?: string;
}

/** Unified Dashboard — overlapping app windows showing a unified view */
export function DashboardIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Back panel */}
      <rect
        x="8"
        y="6"
        width="28"
        height="20"
        rx="3"
        className="fill-info/10 stroke-info/40"
        strokeWidth="1.5"
      />
      {/* Front panel */}
      <rect
        x="14"
        y="14"
        width="28"
        height="22"
        rx="3"
        className="fill-card stroke-info"
        strokeWidth="1.5"
      />
      {/* Title bar dots */}
      <circle cx="19" cy="19" r="1.2" className="fill-info/40" />
      <circle cx="23.5" cy="19" r="1.2" className="fill-info/20" />
      {/* Content lines */}
      <rect x="18" y="23" width="14" height="2" rx="1" className="fill-info/20" />
      <rect x="18" y="28" width="20" height="2" rx="1" className="fill-info/15" />
      <rect x="18" y="33" width="10" height="2" rx="1" className="fill-info/10" />
    </svg>
  );
}

/** Copilot — a lightbulb with signal rings, representing intelligent suggestions */
export function CopilotIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Outer glow ring */}
      <circle cx="24" cy="22" r="16" className="fill-warning/5" />
      <circle cx="24" cy="22" r="12" className="fill-warning/8" />
      {/* Lightbulb body */}
      <path
        d="M24 8c-6.627 0-12 5.373-12 12 0 4.418 2.386 8.28 5.94 10.36.6.35.96 1 .96 1.69V34c0 1.1.9 2 2 2h6.2c1.1 0 2-.9 2-2v-1.95c0-.69.36-1.34.96-1.69C33.614 28.28 36 24.418 36 20c0-6.627-5.373-12-12-12z"
        className="fill-warning/15 stroke-warning"
        strokeWidth="1.5"
      />
      {/* Filament lines */}
      <path d="M21 26h6" className="stroke-warning/60" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M21 29h6" className="stroke-warning/40" strokeWidth="1.2" strokeLinecap="round" />
      {/* Signal arcs */}
      <path
        d="M34 14c2 2.5 3 5.5 3 8.5"
        className="stroke-warning/30"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M37 11c3 3.5 4.5 7.5 4.5 12"
        className="stroke-warning/15"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Fleet Tracking — a truck with a location pin and route path */
export function FleetIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Route dashed line */}
      <path
        d="M8 34 C12 20, 24 18, 28 26 S38 30, 42 22"
        className="stroke-info/25"
        strokeWidth="1.5"
        strokeDasharray="3 3"
        strokeLinecap="round"
      />
      {/* Truck body */}
      <rect
        x="10"
        y="28"
        width="18"
        height="10"
        rx="2"
        className="fill-info/15 stroke-info"
        strokeWidth="1.5"
      />
      {/* Truck cab */}
      <path
        d="M28 32h6a2 2 0 0 1 2 2v4H28V32z"
        className="fill-info/10 stroke-info"
        strokeWidth="1.5"
      />
      {/* Wheels */}
      <circle cx="17" cy="38" r="2.5" className="fill-card stroke-info" strokeWidth="1.5" />
      <circle cx="33" cy="38" r="2.5" className="fill-card stroke-info" strokeWidth="1.5" />
      {/* Location pin */}
      <path
        d="M38 8c-3.3 0-6 2.7-6 6 0 4.5 6 10 6 10s6-5.5 6-10c0-3.3-2.7-6-6-6z"
        className="fill-info/20 stroke-info"
        strokeWidth="1.2"
      />
      <circle cx="38" cy="14" r="2" className="fill-info" />
    </svg>
  );
}

/** Plant Operations — a factory with silo gauges */
export function PlantIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Main building */}
      <rect
        x="6"
        y="18"
        width="20"
        height="22"
        rx="2"
        className="fill-success/10 stroke-success"
        strokeWidth="1.5"
      />
      {/* Silos */}
      <rect x="30" y="10" width="6" height="30" rx="3" className="fill-success/10 stroke-success" strokeWidth="1.2" />
      <rect x="38" y="14" width="6" height="26" rx="3" className="fill-success/10 stroke-success" strokeWidth="1.2" />
      {/* Silo fill levels */}
      <rect x="30" y="24" width="6" height="16" rx="3" className="fill-success/25" />
      <rect x="38" y="30" width="6" height="10" rx="3" className="fill-success/20" />
      {/* Windows */}
      <rect x="10" y="22" width="5" height="4" rx="1" className="fill-success/20" />
      <rect x="17" y="22" width="5" height="4" rx="1" className="fill-success/20" />
      <rect x="10" y="30" width="5" height="4" rx="1" className="fill-success/20" />
      <rect x="17" y="30" width="5" height="4" rx="1" className="fill-success/20" />
      {/* Roof detail */}
      <path d="M6 18 L16 8 L26 18" className="stroke-success" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Smart Scheduling — a calendar with optimized time blocks */
export function SchedulingIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Calendar frame */}
      <rect
        x="6"
        y="10"
        width="36"
        height="32"
        rx="3"
        className="fill-card stroke-info"
        strokeWidth="1.5"
      />
      {/* Header bar */}
      <rect x="6" y="10" width="36" height="8" rx="3" className="fill-info/15" />
      <path d="M6 18h36" className="stroke-info/30" strokeWidth="1" />
      {/* Calendar hooks */}
      <line x1="16" y1="7" x2="16" y2="13" className="stroke-info" strokeWidth="2" strokeLinecap="round" />
      <line x1="32" y1="7" x2="32" y2="13" className="stroke-info" strokeWidth="2" strokeLinecap="round" />
      {/* Time blocks — staggered to show optimization */}
      <rect x="10" y="22" width="12" height="4" rx="1.5" className="fill-info/25" />
      <rect x="26" y="22" width="8" height="4" rx="1.5" className="fill-success/25" />
      <rect x="10" y="29" width="8" height="4" rx="1.5" className="fill-warning/25" />
      <rect x="22" y="29" width="14" height="4" rx="1.5" className="fill-info/20" />
      <rect x="10" y="36" width="16" height="3" rx="1.5" className="fill-info/15" />
    </svg>
  );
}

/** Operational Analytics — a chart with trend line and data points */
export function AnalyticsIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Chart area fill */}
      <path
        d="M8 38 L8 28 L16 24 L24 30 L32 18 L40 14 L40 38 Z"
        className="fill-success/10"
      />
      {/* Trend line */}
      <path
        d="M8 28 L16 24 L24 30 L32 18 L40 14"
        className="stroke-success"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Data points */}
      <circle cx="8" cy="28" r="2.5" className="fill-card stroke-success" strokeWidth="1.5" />
      <circle cx="16" cy="24" r="2.5" className="fill-card stroke-success" strokeWidth="1.5" />
      <circle cx="24" cy="30" r="2.5" className="fill-card stroke-success" strokeWidth="1.5" />
      <circle cx="32" cy="18" r="2.5" className="fill-card stroke-success" strokeWidth="1.5" />
      <circle cx="40" cy="14" r="2.5" className="fill-success" />
      {/* Baseline */}
      <line x1="6" y1="38" x2="42" y2="38" className="stroke-border" strokeWidth="1.5" />
      {/* Grid lines */}
      <line x1="6" y1="30" x2="42" y2="30" className="stroke-border/50" strokeWidth="0.5" strokeDasharray="2 2" />
      <line x1="6" y1="22" x2="42" y2="22" className="stroke-border/50" strokeWidth="0.5" strokeDasharray="2 2" />
    </svg>
  );
}

/** Connect step — plugging cables together */
export function ConnectIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Left plug */}
      <rect x="4" y="18" width="16" height="12" rx="3" className="fill-info/10 stroke-info" strokeWidth="1.5" />
      <rect x="20" y="21" width="4" height="2.5" rx="0.5" className="fill-info" />
      <rect x="20" y="25" width="4" height="2.5" rx="0.5" className="fill-info" />
      {/* Right socket */}
      <rect x="28" y="18" width="16" height="12" rx="3" className="fill-info/10 stroke-info" strokeWidth="1.5" />
      <rect x="24" y="21" width="4" height="2.5" rx="0.5" className="fill-info/30" />
      <rect x="24" y="25" width="4" height="2.5" rx="0.5" className="fill-info/30" />
      {/* Connection sparks */}
      <circle cx="24" cy="16" r="1" className="fill-info/50" />
      <circle cx="26" cy="14" r="0.7" className="fill-info/30" />
      <circle cx="22" cy="33" r="0.7" className="fill-info/30" />
    </svg>
  );
}

/** Configure step — sliders and toggles */
export function ConfigureIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Slider track 1 */}
      <line x1="8" y1="14" x2="40" y2="14" className="stroke-warning/25" strokeWidth="3" strokeLinecap="round" />
      <circle cx="28" cy="14" r="4" className="fill-card stroke-warning" strokeWidth="1.5" />
      {/* Slider track 2 */}
      <line x1="8" y1="24" x2="40" y2="24" className="stroke-warning/25" strokeWidth="3" strokeLinecap="round" />
      <circle cx="18" cy="24" r="4" className="fill-card stroke-warning" strokeWidth="1.5" />
      {/* Slider track 3 */}
      <line x1="8" y1="34" x2="40" y2="34" className="stroke-warning/25" strokeWidth="3" strokeLinecap="round" />
      <circle cx="34" cy="34" r="4" className="fill-card stroke-warning" strokeWidth="1.5" />
      {/* Active fills */}
      <line x1="8" y1="14" x2="28" y2="14" className="stroke-warning/50" strokeWidth="3" strokeLinecap="round" />
      <line x1="8" y1="24" x2="18" y2="24" className="stroke-warning/50" strokeWidth="3" strokeLinecap="round" />
      <line x1="8" y1="34" x2="34" y2="34" className="stroke-warning/50" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Command step — a command center screen with live indicators */
export function CommandIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Monitor frame */}
      <rect
        x="4"
        y="6"
        width="40"
        height="28"
        rx="3"
        className="fill-success/5 stroke-success"
        strokeWidth="1.5"
      />
      {/* Screen content — mini dashboard */}
      <rect x="8" y="10" width="14" height="8" rx="1.5" className="fill-success/15" />
      <rect x="24" y="10" width="16" height="8" rx="1.5" className="fill-info/10" />
      <rect x="8" y="20" width="8" height="4" rx="1" className="fill-warning/15" />
      <rect x="18" y="20" width="8" height="4" rx="1" className="fill-success/15" />
      <rect x="28" y="20" width="12" height="4" rx="1" className="fill-info/10" />
      {/* Live indicator */}
      <circle cx="11" cy="28" r="1.5" className="fill-success" />
      <rect x="15" y="27" width="8" height="2" rx="1" className="fill-success/30" />
      {/* Monitor stand */}
      <path d="M20 34 L28 34 L30 40 L18 40 Z" className="fill-muted stroke-success/30" strokeWidth="1" />
    </svg>
  );
}
