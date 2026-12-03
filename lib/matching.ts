import type { Lab } from "@/lib/demo-data";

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

// A lab matches when it shares at least one research area with the challenge.
// Score: 70 plus 10 per shared area, capped at 95. Best match first.
export function matchLabs(labs: Lab[], researchAreas: string[]): LabMatch[] {
  return labs
    .map((lab) => {
      const sharedAreas = lab.areas.filter((area) => researchAreas.includes(area));
      return {
        lab,
        sharedAreas,
        score: Math.min(95, 70 + 10 * sharedAreas.length),
        whyMatched: `Shares your work in ${sharedAreas.join(" and ")}.`,
      };
    })
    .filter((m) => m.sharedAreas.length > 0)
    .sort((a, b) => b.score - a.score);
}
