import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { AdminSignIn, ReviewCard, ReviewToggle, SignOutButton } from "@/components/admin-console";
import { adminConfigured, isAdmin } from "@/lib/admin";
import { getReviewInbox } from "@/lib/data";
import { PageSkeleton } from "@/components/skeleton";

// The matchmaker console (build plan #7): the team reviews new challenges and picks the labs
// that see them. Behind ADMIN_PASSCODE; not in the sidebar.
export default function AdminPage() {
  return (
    <>
      <PageHeader title="Matchmaker" />
      <main className="p-4 md:p-8">
        <Suspense fallback={<PageSkeleton label="Loading console" />}>
          <Console />
        </Suspense>
      </main>
    </>
  );
}

async function Console() {
  if (!adminConfigured()) {
    return (
      <p className="max-w-md rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">
        The matchmaker console is off. Set <code>ADMIN_PASSCODE</code> to turn it on.
      </p>
    );
  }
  if (!(await isAdmin())) return <AdminSignIn />;

  const { review, items } = await getReviewInbox();
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-6">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">Review new challenges</h2>
          <p className="mt-1 text-sm text-zinc-500">
            {review
              ? "On: new challenges wait here, and labs only see them once you send them."
              : "Off: new challenges go straight to every lab that shares a research area."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/metrics" className="text-sm font-medium text-brand hover:underline">
            Experiment metrics
          </Link>
          <ReviewToggle on={review} />
          <SignOutButton />
        </div>
      </section>

      <h2 className="text-sm font-medium text-zinc-900">
        Waiting for review <span className="text-zinc-500">({items.length})</span>
      </h2>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
          Nothing to review. New challenges show up here while review is on.
        </p>
      ) : (
        items.map((item) => <ReviewCard key={item.challenge.id} item={item} />)
      )}
    </div>
  );
}
