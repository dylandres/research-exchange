// The project (build plan #16 part D): the accepted scope's milestones as a checklist. The lab
// marks one delivered, the company confirms it or asks for changes; when every milestone is
// confirmed the project is completed and each side leaves a short review. Pure, so it's
// unit-tested (lib/project.test.ts).
import type { Role } from "@/lib/demo-data";

export type ProjectMilestone = {
  id: string;
  title: string;
  due: string; // as written in the scope, e.g. "Week 4"
  deliverable: string;
  deliveredAt: string | null;
  note: string; // the lab's delivery note or link
  changeRequest: string; // the company's last "needs changes" note
  confirmedAt: string | null;
};
export type Review = { rating: number; body: string };

export type MilestoneState = "open" | "delivered" | "confirmed";
export const milestoneState = (m: ProjectMilestone): MilestoneState =>
  m.confirmedAt ? "confirmed" : m.deliveredAt ? "delivered" : "open";

// "Week 4" means four weeks after the project started. Other wording has no date.
export function dueDate(due: string, startedAt: string | Date): Date | null {
  const week = /^\s*week\s+(\d{1,2})\s*$/i.exec(due);
  if (!week) return null;
  return new Date(new Date(startedAt).getTime() + Number(week[1]) * 7 * 24 * 60 * 60_000);
}

export function isOverdue(m: ProjectMilestone, startedAt: string | Date, now: Date) {
  const date = dueDate(m.due, startedAt);
  return Boolean(date && milestoneState(m) === "open" && date.getTime() < now.getTime());
}

export const allConfirmed = (milestones: ProjectMilestone[]) =>
  milestones.length > 0 && milestones.every((m) => milestoneState(m) === "confirmed");

// What a side can do with one milestone while the project runs.
export function milestoneActions(role: Role, status: string, m: ProjectMilestone) {
  const running = status === "project";
  const state = milestoneState(m);
  return {
    canDeliver: running && role === "researcher" && state === "open",
    canConfirm: running && role === "company" && state === "delivered",
  };
}

export const canReview = (status: string, reviews: Partial<Record<Role, Review>>, role: Role) =>
  status === "completed" && !reviews[role];

export const deliveredMessage = (title: string) => `Delivered "${title}".`;
export const confirmedMessage = (title: string) => `Confirmed "${title}".`;
export const changesMessage = (title: string, note: string) => `Asked for changes to "${title}": ${note}`;
export const completedMessage = "Every milestone is confirmed. The project is complete.";

export const MAX_RATING = 5;
