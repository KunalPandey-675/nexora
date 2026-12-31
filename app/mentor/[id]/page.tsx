import { getMentor, getMentorReviews } from "@/lib/actions/mentor.actions";
import { getMentorAllowance, getPastSessions } from "@/lib/actions/session.actions";
import { getCurrentPlan } from "@/lib/planServer";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import MentorComponent from "@/components/MentorComponent";
import PastSessions from "@/components/PastSessions";
import { Suspense } from "react";
import { MentorSessionSkeleton } from "@/components/skeletons";
import { Play, Star, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/site";

// Signed-in session view; never indexed.
export const metadata: Metadata = {
  title: "Mentor Session",
  robots: NOINDEX_ROBOTS,
};

interface MentorSessionPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function MentorSessionContent({ id, sessionParam }: { id: string; sessionParam?: string }) {
  const user = await currentUser();
  if (!user) redirect('/sign-in');

  const [mentor, allowance, pastSessions, reviews, plan] = await Promise.all([
    getMentor(id),
    getMentorAllowance(id),
    getPastSessions(id),
    getMentorReviews(id),
    getCurrentPlan(),
  ]);

  if (!mentor) redirect('/mentor');

  const { name, subject, topic, duration, stats } = mentor;
  const reviewCount = Number(stats?.review_count ?? 0);
  const learners = Number(stats?.learners ?? 0);
  const plays = Number(stats?.plays ?? 0);
  const avgRating = Number(stats?.avg_rating ?? 0);

  return (
    <main className="animate-fade-in-up">
      {/* Compact session header */}
      <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{name}</h1>
          <p className="text-sm text-text-secondary mt-1">{topic}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Users size={14} className="text-accent-blue" />
              {learners} {learners === 1 ? 'learner' : 'learners'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Play size={13} className="text-accent-blue" />
              {plays} {plays === 1 ? 'session' : 'sessions'}
            </span>
            {reviewCount > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Star size={13} className="fill-cta-gold text-cta-gold" />
                {avgRating.toFixed(1)} ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="subject-badge">{subject}</span>
          <span className="text-sm text-text-tertiary font-medium">{duration} mins</span>
        </div>
      </div>

      <MentorComponent
        {...mentor}
        mentorId={id}
        userName={user.firstName!}
        userImage={user.imageUrl!}
        allowance={allowance}
      />

      <PastSessions
        mentorName={name}
        sessions={pastSessions}
        initialSessionId={sessionParam}
        canViewTranscript={plan.features.saveHistory}
        canTakeQuiz={plan.features.inlineQuiz}
      />

      {reviews.length > 0 && (
        <section className="rounded-border p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight text-text-primary">Learner reviews</h2>
            {reviewCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-primary">
                <Star className="size-4 fill-cta-gold text-cta-gold" />
                {avgRating.toFixed(1)}
                <span className="font-normal text-text-tertiary">({reviewCount})</span>
              </span>
            )}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review, index) => (
              <figure key={index} className="rounded-2xl bg-surface-sunken p-4">
                <div className="flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <Star
                      key={value}
                      className={cn(
                        'size-3.5',
                        value <= review.rating ? 'fill-cta-gold text-cta-gold' : 'text-border-default'
                      )}
                    />
                  ))}
                </div>
                <blockquote className="mt-2 text-sm leading-relaxed text-text-primary">{review.comment}</blockquote>
                <figcaption className="mt-2 text-xs text-text-tertiary">Verified learner</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

const MentorSession = async ({ params, searchParams }: MentorSessionPageProps) => {
  const { id } = await params;
  const { session } = await searchParams;
  const sessionParam = typeof session === 'string' ? session : undefined;

  return (
    <Suspense fallback={<MentorSessionSkeleton />}>
      <MentorSessionContent id={id} sessionParam={sessionParam} />
    </Suspense>
  )
}

export default MentorSession
