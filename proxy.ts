import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Routes that require a signed-in user. Everything else (landing page, mentor
// library, sign-in) stays public. Server actions still perform their own auth
// checks as defense in depth.
const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/profile(.*)",
  "/subscriptions(.*)",
  "/mentor/new-mentor(.*)",
  "/mentor/:id",
]);

// Public generated metadata images under /mentor, otherwise swallowed by the
// protected /mentor/:id matcher above.
const isPublicMetadataImage = createRouteMatcher([
  "/mentor/opengraph-image",
  "/mentor/twitter-image",
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req) && !isPublicMetadataImage(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
