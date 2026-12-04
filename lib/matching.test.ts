import { describe, expect, it } from "vitest";
import { intakeExamples, intakeOptions, labs } from "@/lib/demo-data";
import { challengeDetails, cleanText, matchLabs, matchScore, MAX_LENGTH, toLines } from "@/lib/matching";

describe("cleanText", () => {
  it("trims whitespace", () => {
    expect(cleanText("  hello \n")).toBe("hello");
  });

  it(`caps text at ${MAX_LENGTH} characters`, () => {
    expect(cleanText("x".repeat(MAX_LENGTH + 50))).toHaveLength(MAX_LENGTH);
  });
});

describe("toLines", () => {
  it("splits on new lines and strips list markers", () => {
    expect(toLines("- False positives < 40%\n• Sensitivity > 95%\n* Third")).toEqual([
      "False positives < 40%",
      "Sensitivity > 95%",
      "Third",
    ]);
  });

  it("drops blank lines", () => {
    expect(toLines("one\n\n  \n- \ntwo")).toEqual(["one", "two"]);
  });

  it("returns nothing for empty input", () => {
    expect(toLines("   ")).toEqual([]);
  });

  it("keeps dashes inside a line", () => {
    expect(toLines("12-week pilot")).toEqual(["12-week pilot"]);
  });
});

describe("matchLabs", () => {
  it("matches only labs that share a research area", () => {
    const result = matchLabs(labs, ["Computer Vision", "Medical Imaging"]);
    expect(result.map((m) => m.lab.id)).toEqual(["ct-applied-ai", "nyu-med-imaging"]);
  });

  it("returns no matches when no lab shares an area", () => {
    expect(matchLabs(labs, ["Materials Science"])).toEqual([]);
    expect(matchLabs(labs, [])).toEqual([]);
  });

  it("scores 70 plus 10 per shared area", () => {
    const [one] = matchLabs(labs, ["Medical Imaging"]);
    expect(one.score).toBe(80);
    const [two] = matchLabs(labs, ["Medical Imaging", "Machine Learning"]);
    expect(two.score).toBe(90);
  });

  it("caps the score at 95", () => {
    const [best] = matchLabs(labs, ["Machine Learning", "Medical Imaging", "Model Interpretability"]);
    expect(best.sharedAreas).toHaveLength(3);
    expect(best.score).toBe(95);
  });

  it("puts the lab with the most shared areas first", () => {
    const result = matchLabs(labs, ["Computer Vision", "Radiology AI", "Medical Imaging"]);
    expect(result[0].lab.id).toBe("nyu-med-imaging");
    expect(result.map((m) => m.score)).toEqual([...result.map((m) => m.score)].sort((a, b) => b - a));
  });

  it("explains the match with the shared areas", () => {
    const [m] = matchLabs(labs, ["Medical Imaging", "Machine Learning"]);
    expect(m.sharedAreas).toEqual(["Machine Learning", "Medical Imaging"]);
    expect(m.whyMatched).toBe("Shares your work in Machine Learning and Medical Imaging.");
  });
});

describe("seed data", () => {
  // New Dec 3 (#10): db-setup fills these for every seed company and challenge.
  it("has a profile for every company and intake answers for every challenge", async () => {
    const { challenges, companies, companyProfiles } = await import("@/lib/demo-data");
    for (const c of companies) expect(companyProfiles[c.id], c.id).toBeDefined();
    for (const c of challenges) {
      expect(intakeExamples[c.id], c.id).toBeDefined();
      expect(companies.map((co) => co.id)).toContain(c.companyId);
    }
  });

  it("keeps some areas without a lab, so matching by hand can be shown", async () => {
    const { labs } = await import("@/lib/demo-data");
    const covered = new Set(labs.flatMap((l) => l.areas));
    expect(covered.has("Cybersecurity")).toBe(false);
    expect(covered.has("Materials Science")).toBe(false);
  });

  it("lists only areas the lab and the challenge really share", async () => {
    const { challenges, labs, matches } = await import("@/lib/demo-data");
    for (const m of matches) {
      const lab = labs.find((l) => l.id === m.labId)!;
      const challenge = challenges.find((c) => c.id === m.challengeId)!;
      const challengeAreas = new Set([...challenge.researchAreas, ...challenge.tags]);
      expect(m.sharedAreas.length, m.id).toBeGreaterThan(0);
      for (const area of m.sharedAreas) {
        expect(lab.areas, `${m.id}: ${area}`).toContain(area);
        expect([...challengeAreas], `${m.id}: ${area}`).toContain(area);
      }
    }
  });

  it("scores every seed match with the formula", async () => {
    const { matches } = await import("@/lib/demo-data");
    for (const m of matches) expect(m.score, m.id).toBe(matchScore(m.sharedAreas.length));
  });
});

// New Dec 3 (#5): intake answers become the chips on challenge cards.
describe("challengeDetails", () => {
  it("turns intake answers into short chips", () => {
    expect(
      challengeDetails({
        duration: "2–3 months",
        hours: "6–10 hours",
        confidentiality: "I would share sensitive information only after signing an NDA.",
        resources: ["General description of the problem", "Anonymized or sample data"],
      }),
    ).toEqual(["2–3 months", "6–10 h/week", "Sensitive data after an NDA", "Sample data available"]);
  });

  it("leaves out what wasn't answered", () => {
    expect(challengeDetails({ duration: "Not sure", hours: "Not sure", confidentiality: "", resources: [] })).toEqual([
      "Timeline open",
    ]);
  });

  it("has a chip for every confidentiality option and every seed example", () => {
    for (const option of intakeOptions.confidentiality) {
      expect(challengeDetails({ duration: "", hours: "", confidentiality: option, resources: [] })).toHaveLength(2);
    }
    for (const answers of Object.values(intakeExamples)) {
      expect(challengeDetails(answers).length).toBeGreaterThanOrEqual(3);
    }
  });
});
