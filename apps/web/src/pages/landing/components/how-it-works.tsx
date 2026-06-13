const steps = [
  {
    number: "01",
    title: "Connect",
    description:
      "Read-first adapters plug into your existing dispatch, batch, GPS, and accounting systems. No rip-and-replace, no cutover risk.",
  },
  {
    number: "02",
    title: "Unify",
    description:
      "Trucks, tickets, plants, orders, and mixes normalize into one live operating model — updated in seconds, not at end of day.",
  },
  {
    number: "03",
    title: "Operate",
    description:
      "Dispatchers get an exception-first board with copilot suggestions they can approve, edit, or dismiss — from the first shift.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-slate-950 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-16">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-eyebrow text-amber-400">
            How it works
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-4xl">
            Live in weeks, not months.
          </h2>
        </div>

        <div className="mt-10 grid gap-8 sm:mt-12 md:grid-cols-3 md:gap-10">
          {steps.map((step) => (
            <div
              key={step.number}
              className="border-t-2 border-slate-700 pt-5"
            >
              <span className="font-mono text-xs font-semibold text-amber-400">{step.number}</span>
              <h3 className="mt-2 text-lg font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
