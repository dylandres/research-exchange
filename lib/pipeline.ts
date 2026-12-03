// One path from match to project, shared by both sides. Each match's status says
// which step it's on. Pure, so it's unit-tested (lib/pipeline.test.ts).
import type { MatchStatus, Role } from "@/lib/demo-data";

export const pipelineSteps = [
  { title: "Matched", description: "We shared the challenge with a lab whose work fits." },
  { title: "Interested", description: "The lab says it can help, and the conversation opens." },
  { title: "Intro Call", description: "Both sides meet for 30 minutes to discuss the problem." },
  { title: "Scoping", description: "Agree on approach, milestones, data access and publication terms." },
  { title: "Project", description: "The pilot or sponsored project starts." },
];

// Index of the step a match is on. Scoping and Project aren't tracked yet.
export function currentStep(status: MatchStatus): number {
  return { notified: 0, interested: 1, intro_scheduled: 2 }[status];
}

// The conversation opens once the lab says yes.
export function isConversationOpen(status: MatchStatus) {
  return status !== "notified";
}

// Short status labels for lists, from each side's point of view.
export const statusLabels: Record<Role, Record<MatchStatus, string>> = {
  company: {
    notified: "Notified",
    interested: "Interested",
    intro_scheduled: "Intro call invite sent",
  },
  researcher: {
    notified: "New",
    interested: "You said yes",
    intro_scheduled: "Intro call invite received",
  },
};
