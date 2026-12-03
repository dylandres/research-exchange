import { describe, expect, it } from "vitest";
import { currentStep, isConversationOpen, pipelineSteps, statusLabels } from "@/lib/pipeline";

describe("pipeline", () => {
  it("has one path for both sides", () => {
    expect(pipelineSteps.map((s) => s.title)).toEqual(["Matched", "Interested", "Intro Call", "Scoping", "Project"]);
  });

  it("puts each status on its step", () => {
    expect(currentStep("notified")).toBe(0);
    expect(currentStep("interested")).toBe(1);
    expect(currentStep("intro_scheduled")).toBe(2);
  });

  it("opens the conversation only after the lab says yes", () => {
    expect(isConversationOpen("notified")).toBe(false);
    expect(isConversationOpen("interested")).toBe(true);
    expect(isConversationOpen("intro_scheduled")).toBe(true);
  });

  it("labels every status for both sides", () => {
    for (const role of ["company", "researcher"] as const) {
      for (const status of ["notified", "interested", "intro_scheduled"] as const) {
        expect(statusLabels[role][status]).toBeTruthy();
      }
    }
  });
});
