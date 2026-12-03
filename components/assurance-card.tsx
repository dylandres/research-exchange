import { ShieldCheck } from "lucide-react";

// The "your ideas / your research are protected" card under each main screen.
export function AssuranceCard({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  return (
    <section className="flex gap-4 rounded-xl border border-brand-50 bg-brand-50/60 p-6">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-50">
        <ShieldCheck className="size-5 text-brand" />
      </span>
      <div>
        <p className="text-xs font-medium text-brand">{eyebrow}</p>
        <h2 className="mt-1 text-lg font-semibold leading-snug text-zinc-900">{title}</h2>
        <p className="mt-3 text-sm text-zinc-600">{body}</p>
      </div>
    </section>
  );
}
