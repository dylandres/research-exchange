import { Suspense, type ReactNode } from "react";
import { AssuranceCard } from "@/components/assurance-card";
import { CollaborationSteps } from "@/components/collaboration-steps";
import { PageHeader } from "@/components/page-header";
import { SubmitChallenge } from "@/components/submit-challenge";
import { challenges, engagementTypes, intakeExamples, researchAreas } from "@/lib/demo-data";
import { getCompanyId } from "@/lib/role";
import { PageSkeleton } from "@/components/skeleton";

// The form starts with the signed-in company's example challenge from the seed data (Meridian
// Health's by default). Submitting saves a new one.
async function PrefilledForm({ children }: { children: ReactNode }) {
  const companyId = await getCompanyId();
  const example = challenges.find((c) => c.companyId === companyId) ?? challenges[0];
  return (
    <SubmitChallenge
      key={companyId}
      defaults={{
        problem: example.title,
        goal: asLines(example.goal),
        researchAreas: example.researchAreas,
        constraints: asLines(example.constraints),
        ...intakeExamples[example.id],
      }}
      areaOptions={researchAreas}
      engagementOptions={engagementTypes}
    >
      {children}
    </SubmitChallenge>
  );
}

const asLines = (items: string[]) => items.map((item) => `- ${item}`).join("\n");

export default function SubmitChallengePage() {
  return (
    <>
      <PageHeader title="Submit a Research Challenge" />
      <main className="p-4 md:p-8">
        <Suspense fallback={<PageSkeleton label="Loading form" layout="split" />}>
          <PrefilledForm>
            <div className="grid gap-6 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <CollaborationSteps
                title="From Match to Collaboration"
                subtitle="How a challenge becomes a research collaboration. Each match moves through the same steps on both sides."
              />
              <AssuranceCard
                eyebrow="Your Ideas Are Protected"
                title="Share structured problem statements before sensitive data."
                body="We help you find the right academic partners while keeping your proprietary data and IP secure."
              />
            </div>
          </PrefilledForm>
        </Suspense>
      </main>
    </>
  );
}
