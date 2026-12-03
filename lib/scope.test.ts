import { describe, expect, it } from "vitest";
import {
  bothAccepted,
  changedSections,
  cleanScope,
  draftFrom,
  ipOptions,
  scopeActions,
  sendProblems,
  type ScopeFields,
  type ScopeVersion,
} from "@/lib/scope";

// New Dec 3 (build plan #16 part C): the written scope.
const draft = draftFrom({
  duration: "12-week pilot",
  goal: ["False positives < 40%", "Sensitivity > 95%"],
  capacity: "1 PhD student and 20% PI time",
  engagementType: "Pilot Project",
  budget: "$20k–$50k",
  dataWhat: "10k scans",
  dataAccess: "In our cloud",
});
const version = (n: number, fields: ScopeFields, extra: Partial<ScopeVersion> = {}): ScopeVersion => ({
  ...fields,
  id: `s${n}`,
  version: n,
  sentAt: "2026-12-03T10:00:00Z",
  acceptedBy: [],
  ...extra,
});

describe("scope", () => {
  it("starts from the challenge, the lab and the data details", () => {
    expect(draft.timeline).toBe("12-week pilot");
    expect(draft.team).toBe("1 PhD student and 20% PI time");
    expect(draft.engagement).toBe("Pilot Project · $20k–$50k");
    expect(draft.data).toBe("10k scans. In our cloud");
    expect(draft.milestones.map((m) => m.title)).toEqual([
      "Kickoff and data access",
      "False positives < 40%",
      "Sensitivity > 95%",
    ]);
    expect(draft.ipTerms).toBe(ipOptions[0]);
  });

  it("needs an approach, a milestone and a timeline to send", () => {
    expect(sendProblems(draft)).toEqual(["Describe the approach."]);
    expect(sendProblems({ ...draft, approach: "Calibrate", milestones: [], timeline: " " })).toEqual([
      "Add at least one milestone.",
      "Give a timeline.",
    ]);
    expect(sendProblems({ ...draft, approach: "Calibrate" })).toEqual([]);
  });

  it("cleans text, drops empty milestones and keeps IP terms to the options", () => {
    const cleaned = cleanScope({
      ...draft,
      approach: "  Calibrate  ",
      milestones: [...draft.milestones, { title: " ", due: "", deliverable: "" }],
      ipTerms: "Anything goes",
    });
    expect(cleaned.approach).toBe("Calibrate");
    expect(cleaned.milestones).toHaveLength(3);
    expect(cleaned.ipTerms).toBe(ipOptions[3]);
  });

  it("lists the sections that changed between versions", () => {
    const next = { ...draft, approach: "New", milestones: draft.milestones.slice(0, 2) };
    expect(changedSections(draft, next)).toEqual(["approach", "milestones"]);
    expect(changedSections(draft, { ...draft, ipNotes: "Patents: talk first" })).toEqual(["ipTerms"]);
    expect(changedSections(draft, draft)).toEqual([]);
  });

  it("lets the lab edit, the company comment, and both accept the latest sent version", () => {
    const v1 = version(1, draft);
    expect(scopeActions("researcher", "scoping", true, [])).toEqual({
      canEdit: true,
      canComment: false,
      canAccept: false,
    });
    expect(scopeActions("company", "scoping", true, [v1])).toEqual({
      canEdit: false,
      canComment: true,
      canAccept: true,
    });
    // Nothing before both signed the NDA, or once it's a project.
    expect(scopeActions("researcher", "scoping", false, [])).toMatchObject({ canEdit: false });
    expect(scopeActions("company", "project", true, [v1])).toMatchObject({ canComment: false, canAccept: false });
    // A side that accepted can't accept again; an unsent draft isn't acceptable.
    const accepted = version(1, draft, { acceptedBy: ["company"] });
    expect(scopeActions("company", "scoping", true, [accepted]).canAccept).toBe(false);
    expect(scopeActions("researcher", "scoping", true, [accepted]).canAccept).toBe(true);
    expect(scopeActions("company", "scoping", true, [version(1, draft, { sentAt: null })]).canAccept).toBe(false);
    // The lab confirms only after the company accepted its version.
    expect(scopeActions("researcher", "scoping", true, [v1]).canAccept).toBe(false);
  });

  it("is done only when both accepted the same version", () => {
    expect(bothAccepted(version(2, draft, { acceptedBy: ["company"] }))).toBe(false);
    expect(bothAccepted(version(2, draft, { acceptedBy: ["company", "researcher"] }))).toBe(true);
    expect(bothAccepted(undefined)).toBe(false);
  });
});
