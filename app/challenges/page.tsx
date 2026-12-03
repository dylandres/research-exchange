import { Suspense } from "react";
import { AssuranceCard } from "@/components/assurance-card";
import { BrowseChallenges } from "@/components/browse-challenges";
import { CollaborationSteps } from "@/components/collaboration-steps";
import { PageHeader } from "@/components/page-header";
import { DEMO_LAB_ID, getLab, getRecommendations } from "@/lib/data";
import { engagementTypes, researchAreas, researcherSteps } from "@/lib/demo-data";

export default function BrowseChallengesPage() {
  return (
    <>
      <PageHeader
        title="Browse Research Challenges"
        subtitle="Find industry problems that match your lab's expertise."
      />
      <main className="p-8">
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading challenges...</p>}>
          <Recommendations />
        </Suspense>
      </main>
    </>
  );
}

// Reads Dr. Morgan's lab profile and the challenges it matched from the database.
async function Recommendations() {
  const [lab, recommendations] = await Promise.all([
    getLab(DEMO_LAB_ID),
    getRecommendations(DEMO_LAB_ID),
  ]);

  return (
    <BrowseChallenges
      defaults={{
        focus: lab.focus,
        areas: lab.areas,
        capacity: lab.capacity,
        engagementTypes: lab.engagementTypes,
      }}
      areaOptions={researchAreas}
      engagementOptions={engagementTypes}
      recommendations={recommendations}
    >
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <CollaborationSteps
          title="From Interest to Funded Research"
          subtitle="How a challenge becomes a sponsored project for your lab."
          steps={researcherSteps}
        />
        <AssuranceCard
          eyebrow="Your Research Stays Yours"
          title="Agree on publication and IP terms before any data access."
          body="Companies commit to publication timelines up front, so industry work can still lead to papers and theses."
          linkText="Learn about publication and IP terms"
        />
      </div>
    </BrowseChallenges>
  );
}
