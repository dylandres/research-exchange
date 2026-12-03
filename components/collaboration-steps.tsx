export function CollaborationSteps({
  title,
  subtitle,
  steps,
}: {
  title: string;
  subtitle: string;
  steps: { title: string; description: string }[];
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
      <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
      <ol className="mt-6 grid grid-cols-2 gap-6 sm:grid-cols-4 sm:gap-4">
        {steps.map((step, i) => (
          <li key={step.title}>
            <div className="flex items-center gap-2">
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${
                  i === 0 ? "bg-brand ring-4 ring-brand-50" : "bg-zinc-400"
                }`}
              >
                {i + 1}
              </span>
              <span className={`h-0.5 flex-1 ${i === 0 ? "bg-brand/60" : "bg-zinc-200"}`} />
            </div>
            <p className="mt-3 text-sm font-medium text-zinc-900">{step.title}</p>
            <p className="mt-1 text-xs text-zinc-500">{step.description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
