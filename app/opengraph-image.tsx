import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderOgImage,
} from "@/lib/og-image";

export const alt =
  "Nexora — AI Voice Mentor Platform for Real-Time Learning";

export const size = OG_SIZE;

export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgImage({
    badge: "AI Voice Learning Platform",
    title: "Master anything with your AI voice mentor",
    subtitle:
      "Learn through natural conversations with personal AI mentors that adapt to your pace.",
  });
}
