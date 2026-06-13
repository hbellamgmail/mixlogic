const outcomes = [
  {
    value: "6 → 1",
    label: "Dispatch, batch, GPS, CRM, QC, and accounting — unified into one operating picture.",
  },
  {
    value: "100%",
    label: "Of copilot suggestions carry their reasoning and a confidence score. No black boxes.",
  },
  {
    value: "0",
    label: "Interruptions when loads run on time. Exception-first means quiet by default.",
  },
];

export function MetricsCallout() {
  return (
    <section className="relative overflow-hidden border-y border-slate-800 bg-slate-900/40 py-14 sm:py-20">
      {/* Faint center glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: "720px",
          height: "320px",
          background: "radial-gradient(ellipse, rgb(245 158 11 / 0.08) 0%, transparent 70%)",
        }}
      />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-6 text-center sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-slate-800 sm:px-8 lg:px-16">
        {outcomes.map((o) => (
          <div key={o.value} className="flex flex-col items-center sm:px-8">
            <span className="bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-4xl font-semibold tracking-tight tabular-nums text-transparent">
              {o.value}
            </span>
            <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-slate-400">
              {o.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
