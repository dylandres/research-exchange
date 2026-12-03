import { AssuranceCard } from "@/components/assurance-card";
import { BrowseChallenges, type Recommendation } from "@/components/browse-challenges";
import { CollaborationSteps } from "@/components/collaboration-steps";
import { PageHeader } from "@/components/page-header";
import {
  challenges,
  companies,
  engagementTypes,
  labs,
  matches,
  researchAreas,
  researcherSteps,
} from "@/lib/demo-data";

// The demo pre-fills Dr. Morgan's lab profile and shows the challenges it matched.
const demoLab = labs[0];

const recommendations: Recommendation[] = matches
  .filter((m) => m.labId === demoLab.id)
  .sort((a, b) => b.score - a.score)
  .map((match) => {
    const challenge = challenges.find((c) => c.id === match.challengeId)!;
    const company = companies.find((c) => c.id === challenge.companyId)!;
    return { match, challenge, company };
  });

export default function BrowseChallengesPage() {
  return (
    <>
      <PageHeader
        title="Browse Research Challenges"
        subtitle="Find industry problems that match your lab's expertise."
      />
      <main className="p-8">
        <BrowseChallenges
          defaults={{
            focus: demoLab.focus,
            areas: demoLab.areas,
            capacity: demoLab.capacity,
            engagementTypes: demoLab.engagementTypes,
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
      </main>
    </>
  );
}
