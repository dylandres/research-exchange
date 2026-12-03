import { AssuranceCard } from "@/components/assurance-card";
import { CollaborationSteps } from "@/components/collaboration-steps";
import { PageHeader } from "@/components/page-header";
import { SubmitChallenge } from "@/components/submit-challenge";
import { challenges, collaborationSteps, labs, matches, researchAreas } from "@/lib/demo-data";

// The demo pre-fills Meridian Health's challenge and shows the labs it matched.
const demoChallenge = challenges.find((c) => c.id === "false-positives")!;

const matchedLabs = matches
  .filter((m) => m.challengeId === demoChallenge.id)
  .sort((a, b) => b.score - a.score)
  .map((m) => labs.find((l) => l.id === m.labId)!);

const asLines = (items: string[]) => items.map((item) => `- ${item}`).join("\n");

export default function SubmitChallengePage() {
  return (
    <>
      <PageHeader
        title="Submit a Research Challenge"
        subtitle="Connect your technical challenge to academic expertise."
      />
      <main className="p-8">
        <SubmitChallenge
          defaults={{
            problem: demoChallenge.title,
            goal: asLines(demoChallenge.goal),
            researchAreas: demoChallenge.researchAreas,
            constraints: asLines(demoChallenge.constraints),
          }}
          areaOptions={researchAreas}
          matchedLabs={matchedLabs}
        >
          <div className="grid gap-6 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <CollaborationSteps
              title="From Match to Collaboration"
              subtitle="A streamlined process from initial introduction to funded research."
              steps={collaborationSteps}
            />
            <AssuranceCard
              eyebrow="Your Ideas Are Protected"
              title="Share structured problem statements before sensitive data."
              body="We help you find the right academic partners while keeping your proprietary data and IP secure."
              linkText="Learn more about our privacy approach"
            />
          </div>
        </SubmitChallenge>
      </main>
    </>
  );
}
