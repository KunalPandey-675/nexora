import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const OG_SIZE = {
  width: 1200,
  height: 630,
};

export const OG_CONTENT_TYPE = "image/png";

interface OgImageOptions {
  badge: string;
  title: string;
  subtitle: string;
}

const displayUrl = SITE_URL.replace(/^https?:\/\//, "");

// Shared 1200x630 social card renderer for the generated OG/Twitter images.
export function renderOgImage({ badge, title, subtitle }: OgImageOptions) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #1a1a2e 0%, #22223f 55%, #1a1a2e 100%)",
          padding: "72px 80px",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 56,
                height: 56,
                borderRadius: 14,
                background: "#d4a853",
                color: "#1a1a2e",
                fontSize: 34,
                fontWeight: 700,
              }}
            >
              N
            </div>
            <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: -0.5 }}>
              {SITE_NAME}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              borderRadius: 999,
              border: "1px solid rgba(212, 168, 83, 0.45)",
              background: "rgba(212, 168, 83, 0.14)",
              color: "#e8c17a",
              fontSize: 22,
              fontWeight: 600,
            }}
          >
            {badge}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 70,
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: -2,
              maxWidth: 980,
            }}
          >
            {title}
          </div>
          <div
            style={{
              marginTop: 26,
              fontSize: 30,
              lineHeight: 1.35,
              color: "rgba(255, 255, 255, 0.66)",
              maxWidth: 900,
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255, 255, 255, 0.14)",
            paddingTop: 26,
            fontSize: 24,
            color: "rgba(255, 255, 255, 0.6)",
          }}
        >
          <div style={{ display: "flex" }}>{displayUrl}</div>
          <div style={{ display: "flex", color: "#d4a853" }}>
            AI Voice Learning Platform
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
    }
  );
}
