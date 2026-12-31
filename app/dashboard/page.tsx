import Cta from "@/components/CTA";
import RecentSessions from "@/components/RecentSessions"
import UpgradeLock from "@/components/UpgradeLock";
import { getUserSessions } from "@/lib/actions/mentor.actions";
import { getMonthlyReport, getPerformanceStats } from "@/lib/actions/insights.actions";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DashboardSectionSkeleton } from "@/components/skeletons";
import { CalendarDays, Clock, Flame, MessageSquare, Star, TrendingUp, Users } from "lucide-react";
import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/site";

// Signed-in view; never indexed.
export const metadata: Metadata = {
  title: "Dashboard",
  robots: NOINDEX_ROBOTS,
};

async function RecentSessionsSection() {
  const recentSessions = await getUserSessions(10);

  return (
    <section className="animate-fade-in-up animate-delay-200">
      <h1 className="text-2xl font-bold tracking-tight text-text-primary mb-1">Recent Sessions</h1>
      <p className="text-sm text-text-tertiary mb-4">Pick up where you left off</p>
      <RecentSessions sessions={recentSessions} />
    </section>
  );
}

const StatTile = ({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) => (
  <div className="flex flex-col gap-1.5 rounded-2xl border border-border-subtle bg-surface-raised p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
    <span className="flex items-center gap-1.5 text-xs font-medium text-text-tertiary">
      <Icon className="size-3.5 text-accent-blue" aria-hidden />
      {label}
    </span>
    <span className="text-2xl font-bold tracking-tight text-text-primary">{value}</span>
  </div>
);

async function MonthlyReportSection() {
  const result = await getMonthlyReport();

  if (!result.ok) {
    return (
      <section className="animate-fade-in-up animate-delay-100">
        <h2 className="mb-3 text-2xl font-bold tracking-tight text-text-primary">Monthly Report</h2>
        <UpgradeLock
          tier="core"
          title={result.code === "upgrade_required" ? "Monthly Report" : "Monthly Report unavailable"}
          description={result.error}
        />
      </section>
    );
  }

  const report = result.data;
  return (
    <section className="animate-fade-in-up animate-delay-100">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-text-primary">Monthly Report</h2>
          <p className="text-sm text-text-tertiary">How your learning looked in {report.monthLabel}</p>
        </div>
        {report.topMentor && (
          <p className="text-xs font-medium text-text-secondary">
            Top mentor: <span className="font-semibold text-text-primary">{report.topMentor.name}</span> ({report.topMentor.sessions}{" "}
            {report.topMentor.sessions === 1 ? "session" : "sessions"})
          </p>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={MessageSquare} label="Conversations" value={String(report.conversations)} />
        <StatTile icon={Clock} label="Minutes learned" value={String(report.minutes)} />
        <StatTile icon={CalendarDays} label="Active days" value={String(report.activeDays)} />
        <StatTile icon={Users} label="Mentors used" value={String(report.uniqueMentors)} />
      </div>
      <p className="mt-3 text-xs text-text-tertiary">
        Average session: {report.averageMinutes} min
        {report.averageRating !== null && (
          <>
            <span className="mx-1.5" aria-hidden>·</span>
            <span className="inline-flex items-center gap-1 align-middle">
              <Star className="size-3 fill-cta-gold text-cta-gold" aria-hidden />
              {report.averageRating.toFixed(1)} avg rating
            </span>
          </>
        )}
      </p>
    </section>
  );
}

async function PerformanceSection() {
  const result = await getPerformanceStats();

  if (!result.ok) {
    return (
      <section className="animate-fade-in-up animate-delay-300">
        <h2 className="mb-3 text-2xl font-bold tracking-tight text-text-primary">Performance Dashboard</h2>
        <UpgradeLock
          tier="pro"
          title={result.code === "upgrade_required" ? "Full Performance Dashboard" : "Dashboard unavailable"}
          description={result.error}
        />
      </section>
    );
  }

  const stats = result.data;
  const maxSubjectSessions = Math.max(1, ...stats.sessionsBySubject.map((item) => item.sessions));

  return (
    <section className="animate-fade-in-up animate-delay-300">
      <div className="mb-4">
        <h2 className="text-2xl font-bold tracking-tight text-text-primary">Performance Dashboard</h2>
        <p className="text-sm text-text-tertiary">Your all-time progress across every mentor</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={TrendingUp} label="Total conversations" value={String(stats.totalConversations)} />
        <StatTile icon={Clock} label="Total minutes" value={String(stats.totalMinutes)} />
        <StatTile icon={Flame} label="Current streak" value={`${stats.currentStreakDays}d`} />
        <StatTile
          icon={Star}
          label="Average rating"
          value={stats.averageRating !== null ? stats.averageRating.toFixed(1) : "—"}
        />
      </div>
      {stats.sessionsBySubject.length > 0 && (
        <div className="mt-4 rounded-2xl border border-border-subtle bg-surface-raised p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-text-tertiary">Sessions by subject</h3>
          <div className="mt-3 flex flex-col gap-2.5">
            {stats.sessionsBySubject.map((item) => (
              <div key={item.subject} className="flex items-center gap-3">
                <span className="w-20 shrink-0 truncate text-xs font-medium capitalize text-text-secondary">{item.subject}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                  <div
                    className="h-full rounded-full bg-accent-blue"
                    style={{ width: `${Math.max(6, (item.sessions / maxSubjectSessions) * 100)}%` }}
                  />
                </div>
                <span className="w-6 shrink-0 text-right text-xs font-semibold text-text-primary">{item.sessions}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const Page = async () => {
    const { userId } = await auth();
    if (!userId) redirect('/sign-in');

    return (
        <main className="flex flex-col gap-10">
            <Cta />
            <Suspense fallback={<DashboardSectionSkeleton />}>
              <MonthlyReportSection />
            </Suspense>
            <Suspense fallback={<DashboardSectionSkeleton />}>
              <PerformanceSection />
            </Suspense>
            <Suspense fallback={<DashboardSectionSkeleton />}>
              <RecentSessionsSection />
            </Suspense>
        </main>
    )
}

export default Page;
