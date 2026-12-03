import { Suspense } from "react";
import { AssuranceCard } from "@/components/assurance-card";
import { BrowseChallenges } from "@/components/browse-challenges";
import { CollaborationSteps } from "@/components/collaboration-steps";
import { PageHeader } from "@/components/page-header";
import { getLab, getRecommendations } from "@/lib/data";
import { getLabId } from "@/lib/role";

export default function NewMatchesPage() {
  return (
    <>
      <PageHeader title="New Matches" subtitle="Company challenges we matched to your lab." />
      <main className="p-8">
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading challenges...</p>}>
          <Recommendations />
        </Suspense>
      </main>
    </>
  );
}

// Reads the signed-in lab and the challenges matched to it that it hasn't answered.
async function Recommendations() {
  const labId = await getLabId();
  const [lab, recommendations] = await Promise.all([getLab(labId), getRecommendations(labId)]);

  return (
    <BrowseChallenges
      labId={lab.id}
      labAreas={lab.areas}
      recommendations={recommendations.filter((r) => r.match.status === "notified")}
    >
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <CollaborationSteps
          title="From Match to Project"
          subtitle="Every match moves through the same steps, for you and the company."
        />
        <AssuranceCard
          eyebrow="Your Research Stays Yours"
          title="Agree on publication and IP terms before any data access."
          body="Companies see your lab profile first. Publication timelines and IP terms are set during scoping, before you receive any data."
        />
      </div>
    </BrowseChallenges>
  );
}
