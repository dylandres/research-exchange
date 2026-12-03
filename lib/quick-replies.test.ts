import { describe, expect, it } from "vitest";
import { quickReplies, type ReplyContext } from "@/lib/quick-replies";

const base: Omit<ReplyContext, "viewer" | "to"> = {
  challengeTitle: "How can we reduce false positives in medical imaging models?",
  constraints: ["12-week pilot", "HIPAA-sensitive", "Data stays in company cloud"],
  relevantWork: ["Calibrated screening models (2025).", "Explaining radiology triage (2024)."],
  invite: null,
};
const company: ReplyContext = { ...base, viewer: "company", to: "Dr. Morgan" };
const lab: ReplyContext = { ...base, viewer: "researcher", to: "Dylan" };
const when = "Mon, Dec 7, 2:00 PM ET";

describe("quick replies", () => {
  const every = [company, lab].flatMap((ctx) =>
    ([null, "pending", "accepted", "declined"] as const).map((status) => ({
      ...ctx,
      invite: status && { when, status },
    })),
  );

  it("always writes a full message that names the other person, never just the label", () => {
    for (const ctx of every) {
      const replies = quickReplies(ctx);
      expect(replies).toHaveLength(3);
      for (const { label, text } of replies) {
        expect(text).not.toBe(label);
        expect(text).toContain(ctx.to);
        expect(text.length).toBeGreaterThan(40);
        expect(text).toMatch(/[.?]$/);
      }
    }
  });

  it("asks a real question about the approach", () => {
    const ask = quickReplies(company).find((r) => r.label === "Ask about approach")!;
    expect(ask.text).toBe(
      'Hi Dr. Morgan, how would your lab approach "How can we reduce false positives in medical imaging models"? What would the first few weeks look like, and what would you need from us to get started?',
    );
  });

  it("explains data access from the challenge and the lab's work from its profile", () => {
    expect(quickReplies(company)[2].text).toContain("12-week pilot; HIPAA-sensitive; Data stays in company cloud.");
    expect(quickReplies(lab)[0].text).toContain(
      "Calibrated screening models (2025); Explaining radiology triage (2024).",
    );
  });

  it("follows the intro call", () => {
    expect(quickReplies(company)[0]).toMatchObject({ label: "Propose an intro call", pickTime: true });
    expect(quickReplies({ ...company, invite: { when, status: "pending" } })[0].label).toBe("Check on the invite");
    expect(quickReplies({ ...company, invite: { when, status: "accepted" } })[0].text).toContain(when);
    expect(quickReplies(lab)[2].label).toBe("Suggest a call");
    expect(quickReplies({ ...lab, invite: { when, status: "pending" } })[2].text).toBe(
      `Thanks, Dylan. ${when} works for me, and I'm looking forward to it.`,
    );
  });
});

// New Dec 3 (build plan #16 part A): once the call has happened, both sides get a follow-up.
describe("quick replies after the call", () => {
  it("offers a follow-up instead of call planning", () => {
    const invite = { when, status: "accepted" } as const;
    const forCompany = quickReplies({ ...company, invite, callDone: true });
    expect(forCompany.map((r) => r.label)).toEqual([
      "Follow up on the call",
      "Ask about approach",
      "Explain data access",
    ]);
    expect(forCompany[0].text).toMatch(/^Thanks for the call, Dr\. Morgan\./);
    const forLab = quickReplies({ ...lab, invite, callDone: true });
    expect(forLab.map((r) => r.label)).toContain("Follow up on the call");
    expect(forLab.map((r) => r.label)).not.toContain("Prepare for the call");
  });
});
