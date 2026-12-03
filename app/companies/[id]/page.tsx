import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Banknote, Building2, Check, Globe, MapPin, ShieldCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { CompanyProfileForm } from "@/components/company-profile-form";
import { getCompanyProfile } from "@/lib/data";
import { companyStages, engagementTypes } from "@/lib/demo-data";
import { getCompanyId, getRole } from "@/lib/role";
import { PageSkeleton } from "@/components/skeleton";

// What a company tells labs about itself (build plan #9b). Labs see it before saying yes.
export default function CompanyProfilePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <PageHeader title="Company Profile" />
      <main className="p-4 md:p-8">
        <Suspense fallback={<PageSkeleton label="Loading company" layout="split" />}>
          <CompanyProfile params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function CompanyProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [company, role, companyId] = await Promise.all([getCompanyProfile(id), getRole(), getCompanyId()]);
  if (!company) notFound();
  // The signed-in company edits its own profile; everyone else sees it read-only.
  const own = role === "company" && company.id === companyId;

  const facts = [
    { icon: Building2, label: "Stage", value: [company.stage, company.size].filter(Boolean).join(" · ") },
    { icon: MapPin, label: "Location", value: company.location },
    { icon: Globe, label: "Website", value: company.website },
    { icon: Banknote, label: "Budget", value: company.budget },
    { icon: ShieldCheck, label: "Data sharing", value: company.dataSharing },
  ].filter((f) => f.value);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col gap-6">
        <section className="flex gap-5 rounded-xl border border-zinc-200 bg-white p-6">
          <span
            className={`flex size-20 shrink-0 items-center justify-center rounded-xl text-3xl font-semibold text-white ${company.color}`}
          >
            {company.initial}
          </span>
          <div>
            <h2 className="text-xl font-semibold text-zinc-900">{company.name}</h2>
            <p className="mt-1 text-sm text-zinc-500">
              {company.contact} · {company.team}
            </p>
            {company.about && <p className="mt-3 text-sm text-zinc-700">{company.about}</p>}
          </div>
        </section>

        {own && (
          <CompanyProfileForm
            profile={{
              about: company.about,
              website: company.website,
              stage: company.stage,
              size: company.size,
              location: company.location,
              dataSharing: company.dataSharing,
              budget: company.budget,
              engagementTypes: company.engagementTypes,
            }}
            stageOptions={companyStages}
            engagementOptions={engagementTypes}
          />
        )}

        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <h3 className="font-semibold text-zinc-900">Past research collaborations</h3>
          {company.pastCollaborations.length ? (
            <ul className="mt-2 flex flex-col gap-2 text-sm text-zinc-700">
              {company.pastCollaborations.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-zinc-500">None yet. This would be their first research collaboration.</p>
          )}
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

        {company.engagementTypes.length > 0 && (
          <section className="rounded-xl border border-zinc-200 bg-white p-6">
            <h3 className="font-semibold text-zinc-900">Open to</h3>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {company.engagementTypes.map((type) => (
                <li key={type} className="rounded-full border border-zinc-200 px-2.5 py-0.5 text-xs text-zinc-700">
                  {type}
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="flex gap-2 px-1 text-xs text-zinc-500">
          <Users className="mt-0.5 size-3.5 shrink-0" />
          Labs see this profile before they say yes to a challenge.
        </p>
      </aside>
    </div>
  );
}
