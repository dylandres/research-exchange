import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { AdminSignIn } from "@/components/admin-console";
import { adminConfigured, isAdmin } from "@/lib/admin";
import { getFunnelCounts } from "@/lib/data";
import { buildMetrics, formatRate, type MetricStatus } from "@/lib/metrics";
import { PageSkeleton } from "@/components/skeleton";

// Experiment metrics (build plan #8): the funnel from live activity, against the team's thresholds.
export default function MetricsPage() {
  return (
    <>
      <PageHeader title="Experiment Metrics" />
      <main className="p-4 md:p-8">
        <Suspense fallback={<PageSkeleton label="Loading metrics" />}>
          <Metrics />
        </Suspense>
      </main>
    </>
  );
}

const statusStyle: Record<MetricStatus, { label: string; className: string }> = {
  meets: { label: "Meets", className: "bg-emerald-50 text-emerald-700" },
  below: { label: "Below target", className: "bg-amber-50 text-amber-800" },
  breaks: { label: "Breaks", className: "bg-red-50 text-red-700" },
  "no-data": { label: "No data", className: "bg-zinc-100 text-zinc-500" },
  "no-target": { label: "No target", className: "bg-zinc-100 text-zinc-500" },
};

async function Metrics() {
  if (!adminConfigured()) {
    return <p className="text-sm text-zinc-600">The console is off. Set ADMIN_PASSCODE to turn it on.</p>;
  }
  if (!(await isAdmin())) return <AdminSignIn />;
  const metrics = buildMetrics(await getFunnelCounts());

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <Link href="/admin" className="flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" />
        Matchmaker
      </Link>
      <section className="rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-zinc-900">Funnel</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Real activity only. Seed data and anything done in demo mode are left out.
        </p>
        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-left text-xs uppercase tracking-wide text-zinc-400">
              <th className="py-2 font-medium">Step</th>
              <th className="py-2 font-medium">Count</th>
              <th className="py-2 font-medium">Rate</th>
              <th className="py-2 font-medium">Target</th>
              <th className="py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.label} className="border-b border-zinc-100 last:border-0">
                <th scope="row" className="py-3 pr-4 text-left font-medium text-zinc-900">
                  {m.label}
                </th>
                <td className="py-3 pr-4 tabular-nums text-zinc-600">
                  {m.numerator} of {m.denominator}
                </td>
                <td className="py-3 pr-4 tabular-nums font-semibold text-zinc-900">{formatRate(m.rate)}</td>
                <td className="py-3 pr-4 text-zinc-500">
                  {m.threshold ? `≥ ${Math.round(m.threshold.min * 100)}%` : "None set"}
                </td>
                <td className="py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyle[m.status].className}`}>
                    {statusStyle[m.status].label}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-xs text-zinc-500">
          Reservations (target ≥ 25%, breaks below 10%) aren&apos;t tracked yet: they need the paid step (build plan
          #6).
        </p>
      </section>
    </div>
  );
}
