import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/skeleton";
import { getProjects } from "@/lib/data";
import { formatDay } from "@/lib/format";
import { getRole } from "@/lib/role";

// Running and completed projects for this side (build plan #16 part D).
export default function ProjectsPage() {
  return (
    <>
      <PageHeader title="Projects" />
      <main className="p-4 md:p-8">
        <Suspense fallback={<PageSkeleton label="Loading projects" />}>
          <ProjectList />
        </Suspense>
      </main>
    </>
  );
}

async function ProjectList() {
  const role = await getRole();
  const projects = await getProjects(role);
  if (projects.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
        No projects yet. A match becomes a project when you both accept its scope.
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {projects.map((p) => (
        <li key={p.matchId}>
          <Link
            href={`/matches/${p.matchId}`}
            className="flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-5 hover:border-zinc-300"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold text-zinc-900">{p.title}</h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    p.status === "completed" ? "bg-zinc-100 text-zinc-600" : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {p.status === "completed" ? "Completed" : "Running"}
                </span>
              </div>
              <p className="mt-1 text-sm text-zinc-500">
                {p.partner}
                {p.startedAt && ` · started ${formatDay(p.startedAt)}`}
              </p>
              <div className="mt-3 flex items-center gap-3 text-sm text-zinc-600">
                <div
                  role="progressbar"
                  aria-label="Milestones confirmed"
                  aria-valuemin={0}
                  aria-valuemax={p.total}
                  aria-valuenow={p.confirmed}
                  className="h-1.5 w-32 overflow-hidden rounded-full bg-zinc-100"
                >
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${p.total ? (100 * p.confirmed) / p.total : 0}%` }}
                  />
                </div>
                {p.confirmed} of {p.total} milestones
                {p.next && <span className="max-sm:hidden"> · next: {p.next}</span>}
              </div>
            </div>
            <ChevronRight className="size-5 shrink-0 text-zinc-400" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
