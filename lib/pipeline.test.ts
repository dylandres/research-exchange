import { describe, expect, it } from "vitest";
import {
  canEndMatch,
  closedStep,
  endedMessage,
  callTurn,
  canRecordOutcome,
  currentStep,
  inviteReply,
  isConversation,
  isConversationOpen,
  matchLabel,
  outcomeMessage,
  pipelineSteps,
  statusAfterOutcomes,
  statusLabels,
} from "@/lib/pipeline";

describe("pipeline", () => {
  it("has one path for both sides", () => {
    expect(pipelineSteps.map((s) => s.title)).toEqual(["Matched", "Interested", "Intro Call", "Scoping", "Project"]);
  });

  it("puts each status on its step", () => {
    expect(currentStep("suggested")).toBe(0);
    expect(currentStep("notified")).toBe(0);
    expect(currentStep("interested")).toBe(1);
    expect(currentStep("intro_scheduled")).toBe(2);
  });

  it("opens the conversation only after the lab says yes", () => {
    expect(isConversationOpen("suggested")).toBe(false);
    expect(isConversationOpen("notified")).toBe(false);
    expect(isConversationOpen("interested")).toBe(true);
    expect(isConversationOpen("intro_scheduled")).toBe(true);
  });

  it("labels every status for both sides", () => {
    for (const role of ["company", "researcher"] as const) {
      for (const status of [
        "suggested",
        "notified",
        "interested",
        "intro_scheduled",
        "scoping",
        "project",
        "completed",
        "closed",
      ] as const) {
        expect(statusLabels[role][status]).toBeTruthy();
      }
    }
  });

  it("labels a booked call and a request for another time", () => {
    expect(matchLabel("company", "intro_scheduled", "accepted")).toBe("Intro call booked");
    expect(matchLabel("researcher", "intro_scheduled", "accepted")).toBe("Intro call booked");
    expect(matchLabel("company", "intro_scheduled", "declined")).toBe("New time requested");
    expect(matchLabel("researcher", "intro_scheduled", "declined")).toBe("You asked for another time");
    expect(matchLabel("company", "intro_scheduled", "pending")).toBe("Intro call invite sent");
    expect(matchLabel("company", "interested", null)).toBe("Interested");
  });

  it("knows whose turn it is on the intro call", () => {
    expect(callTurn("notified", null)).toBeNull();
    expect(callTurn("interested", null)).toBe("company");
    expect(callTurn("intro_scheduled", "pending")).toBe("researcher");
    expect(callTurn("intro_scheduled", "declined")).toBe("company");
    expect(callTurn("intro_scheduled", "accepted")).toBeNull();
  });

  it("writes the chat reply for an invite answer", () => {
    const at = "2026-12-07T19:00:00.000Z"; // Mon, Dec 7, 2:00 PM ET
    expect(inviteReply("accepted", at)).toBe(
      "Accepted the intro call: Mon, Dec 7, 2:00 PM ET · 30 minutes · Video call",
    );
    expect(inviteReply("declined", at)).toBe(
      "Could we find another time than Mon, Dec 7, 2:00 PM ET? Please propose a new one.",
    );
  });
});

// New Dec 3 (build plan #16 part A): what happens after the intro call.
describe("after the intro call", () => {
  const start = new Date("2026-12-07T15:00:00Z");

  it("asks for an answer only once an accepted call has ended", () => {
    expect(canRecordOutcome("intro_scheduled", "accepted", start, new Date("2026-12-07T15:29:00Z"))).toBe(false);
    expect(canRecordOutcome("intro_scheduled", "accepted", start, new Date("2026-12-07T15:30:00Z"))).toBe(true);
    expect(canRecordOutcome("intro_scheduled", "pending", start, new Date("2026-12-08T00:00:00Z"))).toBe(false);
    expect(canRecordOutcome("intro_scheduled", "declined", start, new Date("2026-12-08T00:00:00Z"))).toBe(false);
    expect(canRecordOutcome("scoping", "accepted", start, new Date("2026-12-08T00:00:00Z"))).toBe(false);
    expect(canRecordOutcome("intro_scheduled", "accepted", null, new Date("2026-12-08T00:00:00Z"))).toBe(false);
  });

  it("moves to scoping only when both continue, and closes on either not a fit", () => {
    const go = { choice: "continue", reason: "" } as const;
    const no = { choice: "not_fit", reason: "Budget" } as const;
    expect(statusAfterOutcomes({})).toBeNull();
    expect(statusAfterOutcomes({ company: go })).toBeNull();
    expect(statusAfterOutcomes({ company: go, researcher: go })).toBe("scoping");
    expect(statusAfterOutcomes({ researcher: no })).toBe("closed");
    expect(statusAfterOutcomes({ company: go, researcher: no })).toBe("closed");
  });

  it("puts scoping and closed matches on the right step, with labels for both sides", () => {
    expect(currentStep("scoping")).toBe(3);
    expect(currentStep("closed")).toBe(2);
    expect(matchLabel("company", "scoping")).toBe("Scoping");
    expect(matchLabel("researcher", "closed")).toBe("Closed");
    expect(matchLabel("company", "intro_scheduled", "accepted", true)).toBe("How did the call go?");
    // New Dec 3 (#16 part B): a scoping match waiting for your signature.
    expect(matchLabel("researcher", "scoping", "accepted", false, true)).toBe("Sign the NDA");
    // New Dec 3 (#16 part C): the scope's to-do, and the project step.
    expect(matchLabel("company", "scoping", "accepted", false, false, "Review the scope")).toBe("Review the scope");
    expect(matchLabel("company", "project")).toBe("Project");
    expect(currentStep("project")).toBe(4);
    // New Dec 3 (#16 part D): a completed project is past the last step (all done).
    expect(currentStep("completed")).toBe(5);
    expect(matchLabel("researcher", "completed")).toBe("Completed");
    expect(isConversationOpen("project")).toBe(true);
  });

  it("keeps the chat open in scoping and read-only once closed", () => {
    expect(isConversationOpen("scoping")).toBe(true);
    expect(isConversationOpen("closed")).toBe(false);
    expect(isConversation("closed")).toBe(true);
    expect(callTurn("scoping", "accepted")).toBeNull();
    expect(callTurn("closed", null)).toBeNull();
  });

  it("writes the chat message for each answer", () => {
    expect(outcomeMessage({ choice: "continue", reason: "" })).toBe(
      "Thanks for the call. I'd like to continue to scoping.",
    );
    expect(outcomeMessage({ choice: "not_fit", reason: "Data access" })).toBe(
      "Thanks for the call. This isn't a fit for us right now (Data access).",
    );
  });

  // New Dec 3 (build plan #16): either side can end an open match.
  it("lets either side end an open match, and shows the step it was closed from", () => {
    expect(["interested", "intro_scheduled", "scoping", "project"].every((s) => canEndMatch(s as never))).toBe(true);
    expect(["notified", "suggested", "completed", "closed"].some((s) => canEndMatch(s as never))).toBe(false);
    expect(closedStep("scoping")).toBe(3);
    expect(closedStep("interested")).toBe(1);
    expect(closedStep(null)).toBe(2); // older rows: closed after the call
    expect(endedMessage("Budget")).toBe("I'm ending this match (Budget). Thank you for your time.");
  });
});
