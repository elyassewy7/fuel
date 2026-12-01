import { ImageResponse } from "next/og";

export async function GET(_req, { params }) {
  const { size } = await params;
  const s = parseInt(size) || 512;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0b" }}>
        <div style={{ width: s * 0.7, height: s * 0.7, borderRadius: "50%", background: "#10b981", color: "#0a0a0b", fontSize: s * 0.42, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
          F
        </div>
      </div>
    ),
    { width: s, height: s }
  );
}
