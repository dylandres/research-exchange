// One path from match to project, shared by both sides. Each match's status says
// which step it's on. Pure, so it's unit-tested (lib/pipeline.test.ts).
import type { MatchStatus, Role } from "@/lib/demo-data";
import { formatSlot } from "@/lib/format";

export const pipelineSteps = [
  { title: "Matched", description: "We shared the challenge with a lab whose work fits." },
  { title: "Interested", description: "The lab says it can help, and the conversation opens." },
  { title: "Intro Call", description: "Both sides meet for 30 minutes to discuss the problem." },
  { title: "Scoping", description: "Agree on approach, milestones, data access and publication terms." },
  { title: "Project", description: "The pilot or sponsored project starts." },
];

// Index of the step a match is on. Scoping and Project aren't tracked yet.
export function currentStep(status: MatchStatus): number {
  return { suggested: 0, notified: 0, interested: 1, intro_scheduled: 2 }[status];
}

// The conversation opens once the lab says yes.
export function isConversationOpen(status: MatchStatus) {
  return status === "interested" || status === "intro_scheduled";
}

// Short status labels for lists, from each side's point of view.
export const statusLabels: Record<Role, Record<MatchStatus, string>> = {
  company: {
    suggested: "In review",
    notified: "Notified",
    interested: "Interested",
    intro_scheduled: "Intro call invite sent",
  },
  researcher: {
    suggested: "In review", // labs never see these; listed for completeness
    notified: "New",
    interested: "You said yes",
    intro_scheduled: "Intro call invite received",
  },
};

// The lab's answer to the latest intro-call invite.
export type CallStatus = "pending" | "accepted" | "declined";

// List label for a match: its status, refined by the answer to the latest invite.
export function matchLabel(role: Role, status: MatchStatus, call?: CallStatus | null) {
  if (status === "intro_scheduled" && call === "accepted") return "Intro call booked";
  if (status === "intro_scheduled" && call === "declined")
    return role === "company" ? "New time requested" : "You asked for another time";
  return statusLabels[role][status];
}

// Who has to act next on the intro call. The company proposes a time when there's no invite
// yet or the lab asked for another one; the lab answers a pending invite.
export function callTurn(status: MatchStatus, call?: CallStatus | null): Role | null {
  if (!isConversationOpen(status)) return null;
  if (!call || call === "declined") return "company";
  if (call === "pending") return "researcher";
  return null;
}

// The chat message saved when the lab answers an invite.
export function inviteReply(response: "accepted" | "declined", startsAt: string | Date) {
  return response === "accepted"
    ? `Accepted the intro call: ${formatSlot(startsAt)} · 30 minutes · Video call`
    : `Could we find another time than ${formatSlot(startsAt)}? Please propose a new one.`;
}
