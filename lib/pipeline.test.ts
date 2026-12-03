import { describe, expect, it } from "vitest";
import {
  callTurn,
  currentStep,
  inviteReply,
  isConversationOpen,
  matchLabel,
  pipelineSteps,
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
      for (const status of ["suggested", "notified", "interested", "intro_scheduled"] as const) {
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
