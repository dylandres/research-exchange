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

// Index of the step a match is on; a completed project is past the last step, so every step
// shows as done. A match can only close after the
// intro call so far (build plan #16 part A), so a closed match stays on Intro Call.
export function currentStep(status: MatchStatus): number {
  return {
    suggested: 0,
    notified: 0,
    interested: 1,
    intro_scheduled: 2,
    scoping: 3,
    project: 4,
    completed: 5,
    closed: 2,
  }[status];
}

// The conversation opens once the lab says yes, and goes read-only when the match closes.
export function isConversationOpen(status: MatchStatus) {
  return (
    status === "interested" ||
    status === "intro_scheduled" ||
    status === "scoping" ||
    status === "project" ||
    status === "completed"
  );
}

// Matches the lab has said yes to, open or closed: they stay in Conversations.
export function isConversation(status: MatchStatus) {
  return isConversationOpen(status) || status === "closed";
}

// Short status labels for lists, from each side's point of view.
export const statusLabels: Record<Role, Record<MatchStatus, string>> = {
  company: {
    suggested: "In review",
    notified: "Notified",
    interested: "Interested",
    intro_scheduled: "Intro call invite sent",
    scoping: "Scoping",
    project: "Project",
    completed: "Completed",
    closed: "Closed",
  },
  researcher: {
    suggested: "In review", // labs never see these; listed for completeness
    notified: "New",
    interested: "You said yes",
    intro_scheduled: "Intro call invite received",
    scoping: "Scoping",
    project: "Project",
    completed: "Completed",
    closed: "Closed",
  },
};

// The lab's answer to the latest intro-call invite.
export type CallStatus = "pending" | "accepted" | "declined";

// List label for a match: its status, refined by the answer to the latest invite.
export function matchLabel(
  role: Role,
  status: MatchStatus,
  call?: CallStatus | null,
  needsAnswer = false,
  ndaToSign = false,
  todo: string | null = null,
) {
  if (needsAnswer) return "How did the call go?";
  if (ndaToSign) return "Sign the NDA";
  if (todo) return todo;
  if (status === "intro_scheduled" && call === "accepted") return "Intro call booked";
  if (status === "intro_scheduled" && call === "declined")
    return role === "company" ? "New time requested" : "You asked for another time";
  return statusLabels[role][status];
}

// Who has to act next on the intro call. The company proposes a time when there's no invite
// yet or the lab asked for another one; the lab answers a pending invite.
export function callTurn(status: MatchStatus, call?: CallStatus | null): Role | null {
  if (status !== "interested" && status !== "intro_scheduled") return null;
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

// ---- After the intro call (build plan #16 part A) ----

export type CallChoice = "continue" | "not_fit";
export type CallOutcome = { choice: CallChoice; reason: string };
export const notFitReasons = ["Timing", "Budget", "Data access", "IP terms", "Scope", "Other"];
export const CALL_MINUTES = 30;

// Each side can say how the call went once the accepted call has ended, until the match moves on.
export function canRecordOutcome(
  status: MatchStatus,
  call: CallStatus | null | undefined,
  startsAt: string | Date | null | undefined,
  now: Date,
) {
  if (status !== "intro_scheduled" || call !== "accepted" || !startsAt) return false;
  return new Date(startsAt).getTime() + CALL_MINUTES * 60_000 <= now.getTime();
}

// Where the match goes after the answers so far: either side's "not a fit" closes it, both
// continuing moves it to scoping, otherwise it waits.
export function statusAfterOutcomes(outcomes: Partial<Record<Role, CallOutcome>>): MatchStatus | null {
  if (outcomes.company?.choice === "not_fit" || outcomes.researcher?.choice === "not_fit") return "closed";
  if (outcomes.company?.choice === "continue" && outcomes.researcher?.choice === "continue") return "scoping";
  return null;
}

// The chat message saved with an answer.
export function outcomeMessage({ choice, reason }: CallOutcome) {
  return choice === "continue"
    ? "Thanks for the call. I'd like to continue to scoping."
    : `Thanks for the call. This isn't a fit for us right now (${reason}).`;
}

// ---- Ending a match (build plan #16) ----

export type Closure = { by: Role; reason: string; from: MatchStatus | null };

// Either side can end a match while it's open: before or after the call, in scoping, or during a
// project. "Not a fit" after the call does the same through recordCallOutcome.
export const canEndMatch = (status: MatchStatus) =>
  status === "interested" || status === "intro_scheduled" || status === "scoping" || status === "project";

// The step a closed match shows: the one it was closed from (Intro Call for older rows).
export const closedStep = (from: MatchStatus | null | undefined) =>
  from && from !== "closed" ? currentStep(from) : currentStep("closed");

export const endedMessage = (reason: string) => `I'm ending this match (${reason}). Thank you for your time.`;
