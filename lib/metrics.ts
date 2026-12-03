// The experiment funnel for the metrics page (build plan #8). Pure, so it's unit-tested
// (lib/metrics.test.ts). Counts come from live activity only: seed and demo rows are left out.

export type FunnelCounts = {
  intakeStarted: number; // got past the first intake step
  challengesSubmitted: number;
  challengesMatched: number; // with at least one lab notified
  labsNotified: number; // matches labs could see
  labsInterested: number; // matches the lab said yes to
  twoWayConversations: number; // matches where both sides sent a message
  invitesSent: number;
  invitesAccepted: number;
  callsAnswered: number; // "how did the call go?" answers
  callsContinued: number;
  scopingReached: number; // matches that got to scoping or beyond (build plan #16)
  projectsStarted: number;
  projectsCompleted: number;
};

export type Threshold = { min: number; breaksBelow?: number };
export type MetricStatus = "meets" | "below" | "breaks" | "no-data" | "no-target";
export type Metric = {
  label: string;
  numerator: number;
  denominator: number;
  rate: number | null; // 0..1, or null with no data
  threshold?: Threshold;
  status: MetricStatus;
};

export function rate(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return Math.min(1, numerator / denominator);
}

export function metricStatus(value: number | null, threshold?: Threshold): MetricStatus {
  if (value === null) return "no-data";
  if (!threshold) return "no-target";
  if (threshold.breaksBelow !== undefined && value < threshold.breaksBelow) return "breaks";
  return value >= threshold.min ? "meets" : "below";
}

// The thresholds the team set for the experiments.
export const thresholds = {
  intakeCompletion: { min: 0.5 },
} satisfies Record<string, Threshold>;

export function buildMetrics(c: FunnelCounts): Metric[] {
  const rows: Omit<Metric, "rate" | "status">[] = [
    {
      label: "Intake completion",
      numerator: c.challengesSubmitted,
      denominator: c.intakeStarted,
      threshold: thresholds.intakeCompletion,
    },
    { label: "Challenges matched to a lab", numerator: c.challengesMatched, denominator: c.challengesSubmitted },
    { label: "Labs that said yes", numerator: c.labsInterested, denominator: c.labsNotified },
    {
      label: "Conversations with replies on both sides",
      numerator: c.twoWayConversations,
      denominator: c.labsInterested,
    },
    { label: "Intro-call invites accepted", numerator: c.invitesAccepted, denominator: c.invitesSent },
    { label: "Calls that continue to scoping", numerator: c.callsContinued, denominator: c.callsAnswered },
    { label: "Scoping that becomes a project", numerator: c.projectsStarted, denominator: c.scopingReached },
    { label: "Projects completed", numerator: c.projectsCompleted, denominator: c.projectsStarted },
  ];
  return rows.map((row) => {
    const value = rate(row.numerator, row.denominator);
    return { ...row, rate: value, status: metricStatus(value, row.threshold) };
  });
}

export const formatRate = (value: number | null) => (value === null ? "No data" : `${Math.round(value * 100)}%`);
