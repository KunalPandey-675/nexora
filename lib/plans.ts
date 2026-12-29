import { countSessionsInMonth, getCalendarMonthStart } from "./sessionConfig";

/**
 * Plan definitions shared by server actions and client UI.
 * Limits are enforced server-side; the UI only mirrors them.
 */

export type PlanTier = "basic" | "core" | "pro";

export interface PlanFeatures {
    /** AI session summary ("recap"). Available on every plan. */
    sessionRecaps: boolean;
    /** View the full transcript of a past session. */
    saveHistory: boolean;
    /** Take the AI-generated quiz for a past session. */
    inlineQuiz: boolean;
    /** Monthly learning report on the dashboard. */
    monthlyReport: boolean;
    /** Full all-time performance dashboard. */
    fullDashboard: boolean;
}

export interface PlanDefinition {
    tier: PlanTier;
    name: string;
    /** Maximum number of mentors the user can create. `null` = unlimited. */
    mentorLimit: number | null;
    /** Conversations allowed per calendar month (UTC). `null` = unlimited. */
    monthlyConversations: number | null;
    /** Conversations allowed with a single mentor. `null` = unlimited. */
    perMentorPlays: number | null;
    /** True when no higher plan exists (hides the upgrade link). */
    isFinal: boolean;
    features: PlanFeatures;
}

export interface QuotaRow {
    mentor_id?: string | null;
    status: string;
    created_at?: string | null;
}

export const BASIC_MONTHLY_CONVERSATIONS = 3;
export const MAX_PLAYS_PER_MENTOR = 2;
export const BASIC_MENTOR_LIMIT = 2;
export const CORE_MENTOR_LIMIT = 5;

export const PLANS: Record<PlanTier, PlanDefinition> = {
    basic: {
        tier: "basic",
        name: "Basic Plan",
        mentorLimit: BASIC_MENTOR_LIMIT,
        monthlyConversations: BASIC_MONTHLY_CONVERSATIONS,
        perMentorPlays: MAX_PLAYS_PER_MENTOR,
        isFinal: false,
        features: {
            sessionRecaps: true,
            saveHistory: false,
            inlineQuiz: false,
            monthlyReport: false,
            fullDashboard: false,
        },
    },
    core: {
        tier: "core",
        name: "Core Learner",
        mentorLimit: CORE_MENTOR_LIMIT,
        monthlyConversations: null,
        perMentorPlays: null,
        isFinal: false,
        features: {
            sessionRecaps: true,
            saveHistory: true,
            inlineQuiz: true,
            monthlyReport: true,
            fullDashboard: false,
        },
    },
    pro: {
        tier: "pro",
        name: "Pro Learner",
        mentorLimit: null,
        monthlyConversations: null,
        perMentorPlays: null,
        isFinal: true,
        features: {
            sessionRecaps: true,
            saveHistory: true,
            inlineQuiz: true,
            monthlyReport: true,
            fullDashboard: true,
        },
    },
};

export const isUnlimitedPlan = (plan: PlanDefinition): boolean =>
    plan.monthlyConversations === null && plan.perMentorPlays === null;

/** Builds the client-facing allowance from the plan and the user's session rows. */
export const buildSessionAllowance = (
    plan: PlanDefinition,
    rows: QuotaRow[],
    mentorId: string,
    now: Date = new Date()
): SessionAllowance => {
    if (isUnlimitedPlan(plan)) {
        return {
            tier: plan.tier,
            planName: plan.name,
            unlimited: true,
            monthlyLimit: null,
            monthlyRemaining: null,
            perMentorLimit: null,
            perMentorRemaining: null,
        };
    }

    const monthStart = getCalendarMonthStart(now);
    const monthlyUsed = countSessionsInMonth(rows, monthStart, now.getTime());
    // The per-mentor cap is part of the same monthly allowance, so it resets each month too.
    const perMentorUsed = countSessionsInMonth(
        rows.filter((row) => row.mentor_id === mentorId),
        monthStart,
        now.getTime()
    );

    return {
        tier: plan.tier,
        planName: plan.name,
        unlimited: false,
        monthlyLimit: plan.monthlyConversations,
        monthlyRemaining:
            plan.monthlyConversations === null ? null : Math.max(0, plan.monthlyConversations - monthlyUsed),
        perMentorLimit: plan.perMentorPlays,
        perMentorRemaining:
            plan.perMentorPlays === null ? null : Math.max(0, plan.perMentorPlays - perMentorUsed),
    };
};
