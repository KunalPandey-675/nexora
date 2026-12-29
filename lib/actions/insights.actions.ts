"use server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseClient } from "../supabase";
import { errorLogger } from "../errorLogger";
import { getCurrentPlan } from "../planServer";
import { CONSUMED_SESSION_STATUSES, getCalendarMonthStart } from "../sessionConfig";

type InsightResult<T> = { ok: true; data: T } | { ok: false; error: string; code?: "upgrade_required" };

type InsightRow = {
    id: string;
    created_at: string;
    duration_seconds: number | null;
    planned_seconds: number | null;
    mentor_id: string;
    mentors?: { name?: string | null; subject?: string | null } | { name?: string | null; subject?: string | null }[] | null;
};

const SESSION_INSIGHT_COLUMNS =
    "id, created_at, duration_seconds, planned_seconds, mentor_id, mentors:mentor_id(name, subject)";

const dayKey = (iso: string) => iso.slice(0, 10);

const sessionMinutes = (row: { duration_seconds?: number | null; planned_seconds?: number | null }) => {
    const seconds = row.duration_seconds ?? row.planned_seconds ?? 0;
    const value = Number(seconds);
    return Number.isFinite(value) && value > 0 ? Math.max(1, Math.round(value / 60)) : 0;
};

const mentorOf = (row: InsightRow) => (Array.isArray(row.mentors) ? row.mentors[0] : row.mentors);

const averageRatingForUser = async (
    supabase: ReturnType<typeof createSupabaseClient>,
    userId: string
): Promise<number | null> => {
    const { data, error } = await supabase.from("session_reviews").select("rating").eq("user_id", userId);
    if (error) {
        errorLogger.warn("Failed to load ratings for insights", { userId, error: error.message });
        return null;
    }
    const ratings = (data ?? []).map((row) => Number(row.rating)).filter((value) => Number.isFinite(value));
    if (ratings.length === 0) return null;
    return ratings.reduce((sum, value) => sum + value, 0) / ratings.length;
};

/** Monthly learning report (Core Learner+). */
export const getMonthlyReport = async (): Promise<InsightResult<MonthlyReport>> => {
    try {
        const { userId } = await auth();
        if (!userId) return { ok: false, error: "You must be signed in." };

        const plan = await getCurrentPlan();
        if (!plan.features.monthlyReport) {
            return {
                ok: false,
                code: "upgrade_required",
                error: "Upgrade to Core Learner to unlock your monthly learning report.",
            };
        }

        const now = new Date();
        const monthStart = getCalendarMonthStart(now);
        const supabase = createSupabaseClient();
        const [sessionsResult, averageRating] = await Promise.all([
            supabase
                .from("session_history")
                .select(SESSION_INSIGHT_COLUMNS)
                .eq("user_id", userId)
                .in("status", [...CONSUMED_SESSION_STATUSES])
                .gte("created_at", monthStart)
                .order("created_at", { ascending: false }),
            averageRatingForUser(supabase, userId),
        ]);

        if (sessionsResult.error) throw sessionsResult.error;
        const rows = (sessionsResult.data ?? []) as InsightRow[];

        const minutes = rows.reduce((total, row) => total + sessionMinutes(row), 0);
        const activeDays = new Set(rows.map((row) => dayKey(row.created_at))).size;
        const mentors = new Map<string, { name: string; sessions: number }>();
        for (const row of rows) {
            const name = mentorOf(row)?.name ?? "Mentor";
            const entry = mentors.get(row.mentor_id) ?? { name, sessions: 0 };
            entry.sessions += 1;
            mentors.set(row.mentor_id, entry);
        }
        const topMentor = [...mentors.values()].sort((a, b) => b.sessions - a.sessions)[0] ?? null;

        return {
            ok: true,
            data: {
                monthLabel: now.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
                conversations: rows.length,
                minutes,
                activeDays,
                uniqueMentors: mentors.size,
                averageMinutes: rows.length > 0 ? Math.round(minutes / rows.length) : 0,
                topMentor,
                averageRating,
            },
        };
    } catch (error) {
        errorLogger.error("Error in getMonthlyReport", error instanceof Error ? error : new Error(String(error)));
        return { ok: false, error: "Unable to load your monthly report. Please try again." };
    }
};

/** All-time performance stats (Pro Learner only). */
export const getPerformanceStats = async (): Promise<InsightResult<PerformanceStats>> => {
    try {
        const { userId } = await auth();
        if (!userId) return { ok: false, error: "You must be signed in." };

        const plan = await getCurrentPlan();
        if (!plan.features.fullDashboard) {
            return {
                ok: false,
                code: "upgrade_required",
                error: "Upgrade to Pro Learner to unlock the full performance dashboard.",
            };
        }

        const now = new Date();
        const monthStart = getCalendarMonthStart(now);
        const supabase = createSupabaseClient();
        const [sessionsResult, averageRating] = await Promise.all([
            supabase
                .from("session_history")
                .select(SESSION_INSIGHT_COLUMNS)
                .eq("user_id", userId)
                .in("status", [...CONSUMED_SESSION_STATUSES])
                .order("created_at", { ascending: false }),
            averageRatingForUser(supabase, userId),
        ]);

        if (sessionsResult.error) throw sessionsResult.error;
        const rows = (sessionsResult.data ?? []) as InsightRow[];

        const totalMinutes = rows.reduce((total, row) => total + sessionMinutes(row), 0);
        const mentorIds = new Set(rows.map((row) => row.mentor_id));
        const subjectCounts = new Map<string, number>();
        const activeDays = new Set<string>();
        for (const row of rows) {
            const subject = mentorOf(row)?.subject ?? "other";
            subjectCounts.set(subject, (subjectCounts.get(subject) ?? 0) + 1);
            activeDays.add(dayKey(row.created_at));
        }

        // Streak ending today (or yesterday if today has no session yet).
        let currentStreakDays = 0;
        const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        if (!activeDays.has(cursor.toISOString().slice(0, 10))) {
            cursor.setUTCDate(cursor.getUTCDate() - 1);
        }
        while (activeDays.has(cursor.toISOString().slice(0, 10))) {
            currentStreakDays += 1;
            cursor.setUTCDate(cursor.getUTCDate() - 1);
        }

        const activeDaysThisMonth = new Set(
            rows.filter((row) => row.created_at >= monthStart).map((row) => dayKey(row.created_at))
        ).size;

        return {
            ok: true,
            data: {
                totalConversations: rows.length,
                totalMinutes,
                activeDaysThisMonth,
                currentStreakDays,
                mentorsUsed: mentorIds.size,
                sessionsBySubject: [...subjectCounts.entries()]
                    .map(([subject, sessions]) => ({ subject, sessions }))
                    .sort((a, b) => b.sessions - a.sessions),
                averageRating,
            },
        };
    } catch (error) {
        errorLogger.error("Error in getPerformanceStats", error instanceof Error ? error : new Error(String(error)));
        return { ok: false, error: "Unable to load your performance dashboard. Please try again." };
    }
};
