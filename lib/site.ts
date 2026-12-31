// Shared site constants for metadata, robots.txt and sitemap.xml.
// Set NEXT_PUBLIC_SITE_URL in the deployment environment to the canonical origin.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://nexora-phi-six.vercel.app"
).replace(/\/+$/, "");

export const SITE_NAME = "Nexora";

export const SITE_TITLE =
  "Nexora — AI Voice Mentor Platform for Real-Time Learning";

export const SITE_DESCRIPTION =
  "Learn anything through natural conversation with Nexora, the AI voice mentor platform. Create your own AI mentor, talk in real time, and track your progress.";

// Private application routes should never be indexed.
export const NOINDEX_ROBOTS = {
  index: false,
  follow: false,
} as const;
