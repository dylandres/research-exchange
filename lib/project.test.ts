import { describe, expect, it } from "vitest";
import {
  allConfirmed,
  canReview,
  dueDate,
  isOverdue,
  milestoneActions,
  milestoneState,
  type ProjectMilestone,
} from "@/lib/project";

// New Dec 3 (build plan #16 part D): the project's milestones.
const m = (extra: Partial<ProjectMilestone> = {}): ProjectMilestone => ({
  id: "x",
  title: "Baseline",
  due: "Week 4",
  deliverable: "",
  deliveredAt: null,
  note: "",
  changeRequest: "",
  confirmedAt: null,
  ...extra,
});
const start = "2026-12-01T15:00:00Z";

describe("project", () => {
  it("reads 'Week N' as N weeks after the start", () => {
    expect(dueDate("Week 4", start)?.toISOString()).toBe("2026-12-29T15:00:00.000Z");
    expect(dueDate("week 1", start)?.toISOString()).toBe("2026-12-08T15:00:00.000Z");
    expect(dueDate("End of January", start)).toBeNull();
  });

  it("flags open milestones past their due date only", () => {
    const later = new Date("2027-01-05T00:00:00Z");
    expect(isOverdue(m(), start, later)).toBe(true);
    expect(isOverdue(m(), start, new Date("2026-12-10T00:00:00Z"))).toBe(false);
    expect(isOverdue(m({ deliveredAt: "2027-01-02T00:00:00Z" }), start, later)).toBe(false);
    expect(isOverdue(m({ due: "Soon" }), start, later)).toBe(false);
  });

  it("moves open → delivered → confirmed", () => {
    expect(milestoneState(m())).toBe("open");
    expect(milestoneState(m({ deliveredAt: "t" }))).toBe("delivered");
    expect(milestoneState(m({ deliveredAt: "t", confirmedAt: "t" }))).toBe("confirmed");
    expect(allConfirmed([m({ deliveredAt: "t", confirmedAt: "t" })])).toBe(true);
    expect(allConfirmed([m({ deliveredAt: "t", confirmedAt: "t" }), m()])).toBe(false);
    expect(allConfirmed([])).toBe(false);
  });

  it("lets the lab deliver and the company confirm, only while the project runs", () => {
    expect(milestoneActions("researcher", "project", m())).toEqual({ canDeliver: true, canConfirm: false });
    expect(milestoneActions("company", "project", m())).toEqual({ canDeliver: false, canConfirm: false });
    expect(milestoneActions("company", "project", m({ deliveredAt: "t" }))).toEqual({
      canDeliver: false,
      canConfirm: true,
    });
    expect(milestoneActions("researcher", "completed", m())).toEqual({ canDeliver: false, canConfirm: false });
  });

  it("asks each side for one review once the project is completed", () => {
    expect(canReview("completed", {}, "company")).toBe(true);
    expect(canReview("completed", { company: { rating: 5, body: "" } }, "company")).toBe(false);
    expect(canReview("project", {}, "company")).toBe(false);
  });
});
