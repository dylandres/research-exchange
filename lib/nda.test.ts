import { describe, expect, it } from "vitest";
import { canShareData, ndaSigned, ndaTerms, signedMessage } from "@/lib/nda";

// New Dec 3 (build plan #16 part B).
describe("NDA", () => {
  const sig = { name: "Dylan Andres", signedAt: "2026-12-03T10:00:00Z" };

  it("counts as signed only when both sides signed", () => {
    expect(ndaSigned({})).toBe(false);
    expect(ndaSigned({ company: sig })).toBe(false);
    expect(ndaSigned({ company: sig, researcher: sig })).toBe(true);
  });

  it("unlocks data details only in scoping with both signatures", () => {
    expect(canShareData("scoping", { company: sig, researcher: sig })).toBe(true);
    expect(canShareData("scoping", { company: sig })).toBe(false);
    expect(canShareData("closed", { company: sig, researcher: sig })).toBe(false);
    // Changed Dec 3 (#16 part D): data details stay editable while the project runs, not after.
    expect(canShareData("project", { company: sig, researcher: sig })).toBe(true);
    expect(canShareData("completed", { company: sig, researcher: sig })).toBe(false);
  });

  it("has the template's terms and a chat message", () => {
    expect(ndaTerms.length).toBeGreaterThanOrEqual(4);
    expect(signedMessage("Dylan Andres")).toBe("Signed the NDA as Dylan Andres.");
  });
});
