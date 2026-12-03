import { ArrowRight, ShieldCheck } from "lucide-react";

// The "your ideas / your research are protected" card under each main screen.
export function AssuranceCard({
  eyebrow,
  title,
  body,
  linkText,
}: {
  eyebrow: string;
  title: string;
  body: string;
  linkText: string;
}) {
  return (
    <section className="flex gap-4 rounded-xl border border-brand-50 bg-brand-50/60 p-6">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-50">
        <ShieldCheck className="size-5 text-brand" />
      </span>
      <div>
        <p className="text-xs font-medium text-brand">{eyebrow}</p>
        <h2 className="mt-1 text-lg font-semibold leading-snug text-zinc-900">{title}</h2>
        <p className="mt-3 text-sm text-zinc-600">{body}</p>
        {/* The page it points to isn't built yet, so this isn't a link. */}
        <span
          title="Not built yet"
          className="mt-4 inline-flex cursor-not-allowed items-center gap-1.5 text-sm font-medium text-brand/60 underline underline-offset-4"
        >
          {linkText}
          <ArrowRight className="size-4" />
        </span>
      </div>
    </section>
  );
}
