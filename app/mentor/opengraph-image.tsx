import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderOgImage,
} from "@/lib/og-image";

export const alt = "Nexora AI Mentor Library — Browse AI Mentors by Subject";

export const size = OG_SIZE;

export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgImage({
    badge: "Mentor Library",
    title: "Browse AI mentors for every subject",
    subtitle:
      "Find an AI mentor, start a natural conversation, and learn at your own pace.",
  });
}
