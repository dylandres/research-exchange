// The written scope (build plan #16 part C). The lab drafts it, sends versions, the company
// comments on sections or accepts, and the match becomes a project once both sides accept the
// same version. Pure, so it's unit-tested (lib/scope.test.ts).
import type { Role } from "@/lib/demo-data";

export type Milestone = { title: string; due: string; deliverable: string };
export type ScopeFields = {
  approach: string;
  milestones: Milestone[];
  timeline: string;
  team: string;
  engagement: string; // engagement type and budget, or "unpaid pilot"
  data: string; // what the lab needs and how it's accessed
  ipTerms: string; // one of ipOptions
  ipNotes: string;
};
export type ScopeVersion = ScopeFields & {
  id: string;
  version: number;
  sentAt: string | null; // null while it's the lab's unsent draft
  acceptedBy: Role[];
};
export type ScopeComment = { id: string; version: number; section: ScopeSection; side: Role; body: string };

export const scopeSections = [
  { key: "approach", label: "Approach" },
  { key: "milestones", label: "Milestones" },
  { key: "timeline", label: "Timeline" },
  { key: "team", label: "Team" },
  { key: "engagement", label: "Engagement and budget" },
  { key: "data", label: "Data" },
  { key: "ipTerms", label: "Publication and IP" },
] as const;
export type ScopeSection = (typeof scopeSections)[number]["key"];

export const ipOptions = [
  "The lab may publish after a 30-day company review; the company owns models trained on its data.",
  "The lab may publish after a 60-day company review; results are owned jointly.",
  "No publication; the company owns all results (usually needs a higher budget).",
  "To be agreed with the university's tech-transfer office.",
];

export const MAX_MILESTONES = 8;

// What the lab starts from: the challenge, the lab profile and the company's data details.
export function draftFrom(input: {
  duration: string;
  goal: string[];
  capacity: string;
  engagementType: string;
  budget: string;
  dataWhat: string;
  dataAccess: string;
}): ScopeFields {
  return {
    approach: "",
    milestones: [
      { title: "Kickoff and data access", due: "Week 1", deliverable: "Access set up and a shared plan" },
      ...input.goal.slice(0, 2).map((goal, i) => ({
        title: goal,
        due: `Week ${4 * (i + 1)}`,
        deliverable: i === 0 ? "Baseline results and error analysis" : "Final model and a short report",
      })),
    ],
    timeline: input.duration,
    team: input.capacity,
    engagement: [input.engagementType, input.budget].filter(Boolean).join(" · "),
    data: [input.dataWhat, input.dataAccess].filter(Boolean).join(". "),
    ipTerms: ipOptions[0],
    ipNotes: "",
  };
}

// Text cleanup and the rules for a version that can be sent.
export function cleanScope(fields: ScopeFields, max = 500): ScopeFields {
  const t = (v: string) => (v ?? "").trim().slice(0, max);
  return {
    approach: t(fields.approach).slice(0, 2000),
    milestones: (fields.milestones ?? [])
      .map((m) => ({ title: t(m.title), due: t(m.due), deliverable: t(m.deliverable) }))
      .filter((m) => m.title)
      .slice(0, MAX_MILESTONES),
    timeline: t(fields.timeline),
    team: t(fields.team),
    engagement: t(fields.engagement),
    data: t(fields.data),
    ipTerms: ipOptions.includes(fields.ipTerms) ? fields.ipTerms : ipOptions[ipOptions.length - 1],
    ipNotes: t(fields.ipNotes),
  };
}

export function sendProblems(fields: ScopeFields): string[] {
  const problems: string[] = [];
  if (!fields.approach.trim()) problems.push("Describe the approach.");
  if (!fields.milestones.some((m) => m.title.trim())) problems.push("Add at least one milestone.");
  if (!fields.timeline.trim()) problems.push("Give a timeline.");
  return problems;
}

// The sections that differ between two versions, to show what changed.
export function changedSections(before: ScopeFields, after: ScopeFields): ScopeSection[] {
  return scopeSections
    .map((s) => s.key)
    .filter((key) =>
      key === "ipTerms"
        ? before.ipTerms !== after.ipTerms || before.ipNotes !== after.ipNotes
        : JSON.stringify(before[key]) !== JSON.stringify(after[key]),
    );
}

// The latest version the lab has sent, if any.
export const latestSent = (versions: ScopeVersion[]) =>
  [...versions].filter((v) => v.sentAt).sort((a, b) => b.version - a.version)[0];

// What each side can do with the scope right now. The lab's sent version is its proposal, so the
// lab accepts only to confirm, after the company has accepted.
export function scopeActions(role: Role, status: string, ndaSigned: boolean, versions: ScopeVersion[]) {
  const sent = latestSent(versions);
  const open = status === "scoping" && ndaSigned;
  return {
    canEdit: open && role === "researcher",
    canComment: open && role === "company" && Boolean(sent),
    canAccept:
      open &&
      Boolean(sent) &&
      !sent!.acceptedBy.includes(role) &&
      (role === "company" || sent!.acceptedBy.includes("company")),
  };
}

// Both sides accepted the same version: the match becomes a project.
export const bothAccepted = (version: ScopeVersion | undefined) =>
  Boolean(version && version.acceptedBy.includes("company") && version.acceptedBy.includes("researcher"));

export const scopeSentMessage = (version: number) => `Sent scope version ${version} for review.`;
export const scopeAcceptedMessage = (version: number) => `Accepted scope version ${version}.`;
