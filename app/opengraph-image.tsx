import { ImageResponse } from "next/og";

// The preview shown when the link is shared (build plan #12).
export const alt = "Research Exchange: matching startups with university researchers";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 96,
        background: "#fafafa",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", fontSize: 72, fontWeight: 700, color: "#18181b" }}>
        Research&nbsp;<span style={{ color: "#b31b1b" }}>Exchange</span>
      </div>
      <div style={{ marginTop: 28, fontSize: 36, color: "#52525b", maxWidth: 900 }}>
        Startups post a research challenge. University labs whose work fits say yes, and you meet them.
      </div>
      <div style={{ display: "flex", gap: 16, marginTop: 56, fontSize: 26 }}>
        {["Matched", "Interested", "Intro Call", "Scoping", "Project"].map((step) => (
          <div key={step} style={{ padding: "10px 22px", borderRadius: 999, background: "#fee2e2", color: "#b31b1b" }}>
            {step}
          </div>
        ))}
      </div>
    </div>,
    size,
  );
}
