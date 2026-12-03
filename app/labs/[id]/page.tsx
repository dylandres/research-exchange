import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Check, Clock, FlaskConical, ShieldCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { LabProfileForm } from "@/components/lab-profile-form";
import { getLab } from "@/lib/data";
import { engagementTypes, researchAreas } from "@/lib/demo-data";
import { getLabId, getRole } from "@/lib/role";
import { PageSkeleton } from "@/components/skeleton";

export default function LabProfilePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <PageHeader title="Lab Profile" />
      <main className="p-4 md:p-8">
        <Suspense fallback={<PageSkeleton label="Loading lab" layout="split" />}>
          <LabProfile params={params} />
        </Suspense>
      </main>
    </>
  );
}

// The lab id comes from the URL and the lab from the database, so this renders per request.
async function LabProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [lab, role, labId] = await Promise.all([getLab(id), getRole(), getLabId()]);
  if (!lab) notFound();
  // The signed-in lab edits its own profile; everyone else sees it read-only.
  const own = role === "researcher" && lab.id === labId;

  const facts = [
    { icon: Users, label: "Capacity", value: lab.capacity },
    { icon: Clock, label: "Response time", value: lab.responseTime },
    { icon: ShieldCheck, label: "Data handling", value: lab.dataHandling },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col gap-6">
        <section className="flex gap-5 rounded-xl border border-zinc-200 bg-white p-6">
          <span className="flex size-20 shrink-0 items-center justify-center rounded-xl bg-brand-50">
            <FlaskConical className="size-9 text-brand" />
          </span>
          <div>
            <h2 className="text-xl font-semibold text-zinc-900">{lab.name}</h2>
            <p className="text-sm text-zinc-700">{lab.institution}</p>
            <p className="mt-1 text-sm text-zinc-500">
              {lab.lead} · {lab.leadTitle}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {lab.areas.map((area) => (
                <span key={area} className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-700">
                  {area}
                </span>
              ))}
            </div>
          </div>
        </section>

        {own && (
          <LabProfileForm
            profile={{ focus: lab.focus, areas: lab.areas, capacity: lab.capacity, engagementTypes: lab.engagementTypes }}
            areaOptions={researchAreas}
            engagementOptions={engagementTypes}
          />
        )}

        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          {!own && (
            <>
              <h3 className="font-semibold text-zinc-900">Research focus</h3>
              <p className="mt-2 mb-6 text-sm text-zinc-700">{lab.focus}</p>
            </>
          )}

          <h3 className="font-semibold text-zinc-900">Relevant work</h3>
          <ul className="mt-2 flex flex-col gap-2 text-sm text-zinc-700">
            {lab.relevantWork.map((work) => (
              <li key={work} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                {work}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="flex flex-col gap-6">
        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <h3 className="font-semibold text-zinc-900">Working together</h3>
          <dl className="mt-3 flex flex-col gap-4 text-sm">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex gap-3">
                <Icon className="mt-0.5 size-4 shrink-0 text-zinc-400" />
                <div>
                  <dt className="text-zinc-500">{label}</dt>
                  <dd className="text-zinc-800">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <h3 className="font-semibold text-zinc-900">Engagement types</h3>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {lab.engagementTypes.map((type) => (
              <li key={type} className="rounded-full border border-zinc-200 px-2.5 py-0.5 text-xs text-zinc-700">
                {type}
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
