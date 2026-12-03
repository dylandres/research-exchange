import { describe, expect, it } from "vitest";
import { labs } from "@/lib/demo-data";
import { cleanText, matchLabs, MAX_LENGTH, toLines } from "@/lib/matching";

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
});
