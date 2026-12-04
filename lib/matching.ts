import { intakeOptions, type Lab } from "@/lib/demo-data";

// Pure rules behind submitting a challenge. No database or framework code here,
// so these are unit-tested directly (lib/matching.test.ts).

export const MAX_LENGTH = 500;

export const cleanText = (value: string) => value.trim().slice(0, MAX_LENGTH);

// "- First\n- Second" -> ["First", "Second"]
export const toLines = (value: string) =>
  cleanText(value)
    .split("\n")
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);

export type LabMatch = { lab: Lab; sharedAreas: string[]; score: number; whyMatched: string };

// Score: 70 plus 10 per shared area, capped at 95.
export const matchScore = (sharedAreas: number) => Math.min(95, 70 + 10 * sharedAreas);

// A lab matches when it shares at least one research area with the challenge. Best match first.
export function matchLabs(labs: Lab[], researchAreas: string[]): LabMatch[] {
  return labs
    .map((lab) => {
      const sharedAreas = lab.areas.filter((area) => researchAreas.includes(area));
      return {
        lab,
        sharedAreas,
        score: matchScore(sharedAreas.length),
        whyMatched: `Shares your work in ${sharedAreas.join(" and ")}.`,
      };
    })
    .filter((m) => m.sharedAreas.length > 0)
    .sort((a, b) => b.score - a.score);
}

// Short labels for the intake answers, shown as chips on challenge cards (build plan #5).
const durationChip: Record<string, string> = {
  "Less than 4 weeks": "Under 4 weeks",
  "4–8 weeks": "4–8 weeks",
  "2–3 months": "2–3 months",
  "More than 3 months": "3+ months",
};
const hoursChip: Record<string, string> = {
  "Less than 3 hours": "Under 3 h/week",
  "3–5 hours": "3–5 h/week",
  "6–10 hours": "6–10 h/week",
  "More than 10 hours": "10+ h/week",
};
const confidentialityChip = [
  "Open to sharing early",
  "Anonymized data first",
  "Sensitive data after an NDA",
  "No proprietary data",
];

export const durationLabel = (duration: string) => durationChip[duration] ?? "Timeline open";

// The chips for a challenge: how long, how much time, how they share data, and what they offer.
export function challengeDetails(answers: {
  duration: string;
  hours: string;
  confidentiality: string;
  resources: string[];
}): string[] {
  const confidentiality = confidentialityChip[intakeOptions.confidentiality.indexOf(answers.confidentiality)];
  const offers = answers.resources.includes("Anonymized or sample data")
    ? "Sample data available"
    : answers.resources.includes("Proprietary/internal data")
      ? "Internal data available"
      : answers.resources.includes("Existing code or software")
        ? "Existing code available"
        : undefined;
  return [durationLabel(answers.duration), hoursChip[answers.hours], confidentiality, offers].filter(
    (chip): chip is string => Boolean(chip),
  );
}
