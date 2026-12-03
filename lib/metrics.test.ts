import { describe, expect, it } from "vitest";
import { buildMetrics, formatRate, metricStatus, rate, type FunnelCounts } from "@/lib/metrics";

// New Dec 3 (build plan #8): the experiment funnel.
const zero: FunnelCounts = {
  intakeStarted: 0,
  challengesSubmitted: 0,
  challengesMatched: 0,
  labsNotified: 0,
  labsInterested: 0,
  twoWayConversations: 0,
  invitesSent: 0,
  invitesAccepted: 0,
  callsAnswered: 0,
  callsContinued: 0,
  scopingReached: 0,
  projectsStarted: 0,
  projectsCompleted: 0,
};

describe("metrics", () => {
  it("computes rates and has no data without a denominator", () => {
    expect(rate(1, 4)).toBe(0.25);
    expect(rate(0, 0)).toBeNull();
    // More finishes than recorded starts (e.g. started before tracking began) caps at 100%.
    expect(rate(3, 2)).toBe(1);
  });

  it("compares a rate with its threshold", () => {
    expect(metricStatus(null, { min: 0.5 })).toBe("no-data");
    expect(metricStatus(0.5, { min: 0.5 })).toBe("meets");
    expect(metricStatus(0.4, { min: 0.5 })).toBe("below");
    expect(metricStatus(0.05, { min: 0.25, breaksBelow: 0.1 })).toBe("breaks");
    // A rate with no target isn't judged (it used to say "meets", which read as a pass).
    expect(metricStatus(0.3, undefined)).toBe("no-target");
  });

  it("builds the funnel in order, with intake completion against 50%", () => {
    const metrics = buildMetrics({
      ...zero,
      intakeStarted: 4,
      challengesSubmitted: 1,
      labsNotified: 3,
      labsInterested: 2,
    });
    expect(metrics.map((m) => m.label)).toEqual([
      "Intake completion",
      "Challenges matched to a lab",
      "Labs that said yes",
      "Conversations with replies on both sides",
      "Intro-call invites accepted",
      "Calls that continue to scoping",
      // New Dec 3 (#16 parts C and D): the steps after scoping.
      "Scoping that becomes a project",
      "Projects completed",
    ]);
    expect(metrics[0]).toMatchObject({ numerator: 1, denominator: 4, rate: 0.25, status: "below" });
    expect(metrics[2]).toMatchObject({ rate: 2 / 3, status: "no-target" });
    expect(metrics[4].status).toBe("no-data");
    const later = buildMetrics({ ...zero, scopingReached: 4, projectsStarted: 2, projectsCompleted: 1 });
    expect(later.slice(-2).map((m) => [m.numerator, m.denominator])).toEqual([
      [2, 4],
      [1, 2],
    ]);
  });

  it("formats rates as whole percentages", () => {
    expect(formatRate(2 / 3)).toBe("67%");
    expect(formatRate(null)).toBe("No data");
  });
});
