import { errorLogger } from "./errorLogger";
import { getCurrentPlan } from "./planServer";
import { buildSessionAllowance, isUnlimitedPlan, type PlanDefinition, type QuotaRow } from "./plans";
import { countSessionsInMonth, getCalendarMonthStart } from "./sessionConfig";
import { createSupabaseClient } from "./supabase";

type SupabaseClient = ReturnType<typeof createSupabaseClient>;

export const quotaStatuses = ["reserved", "active", "completed", "expired"] as const;

/** All session rows that can hold or consume a credit for this user. */
export const loadQuotaRows = async (supabase: SupabaseClient, userId: string): Promise<QuotaRow[]> => {
    const { data, error } = await supabase
        .from("session_history")
        .select("mentor_id, status, created_at")
        .eq("user_id", userId)
        .in("status", [...quotaStatuses]);

    if (error) throw error;
    return (data ?? []) as QuotaRow[];
};

/** Loads only the rows needed to compute the allowance (unlimited plans skip the query). */
export const loadQuotaRowsForPlan = async (
    supabase: SupabaseClient,
    userId: string,
    plan: PlanDefinition
): Promise<QuotaRow[]> => {
    if (isUnlimitedPlan(plan)) return [];
    return loadQuotaRows(supabase, userId);
};

export const getAllowanceForMentor = async (
    supabase: SupabaseClient,
    userId: string,
    mentorId: string,
    plan?: PlanDefinition
): Promise<SessionAllowance> => {
    const resolvedPlan = plan ?? (await getCurrentPlan());
    const rows = await loadQuotaRowsForPlan(supabase, userId, resolvedPlan);
    return buildSessionAllowance(resolvedPlan, rows, mentorId);
};

/** Counts how many mentors the user has and how many more their plan allows. */
export const getMentorCapacityForUser = async (
    userId: string,
    supabase: SupabaseClient = createSupabaseClient(),
    plan?: PlanDefinition
): Promise<MentorCapacityInfo> => {
    const resolvedPlan = plan ?? (await getCurrentPlan());
    const { count, error } = await supabase
        .from("mentors")
        .select("id", { count: "exact", head: true })
        .eq("author", userId);

    if (error) {
        errorLogger.error("Failed to count user mentors", error, { userId });
        throw new Error("Unable to verify your plan limits. Please try again.");
    }

    const mentorsUsed = count ?? 0;
    const mentorLimit = resolvedPlan.mentorLimit;
    return {
        tier: resolvedPlan.tier,
        planName: resolvedPlan.name,
        mentorLimit,
        mentorsUsed,
        remaining: mentorLimit === null ? null : Math.max(0, mentorLimit - mentorsUsed),
        canCreate: mentorLimit === null || mentorsUsed < mentorLimit,
    };
};

/** Mentor + monthly conversation usage for the navbar counters. */
export const getUsageSummaryForUser = async (
    userId: string,
    supabase: SupabaseClient = createSupabaseClient(),
    plan?: PlanDefinition
): Promise<UsageSummary> => {
    const resolvedPlan = plan ?? (await getCurrentPlan());
    const capacity = await getMentorCapacityForUser(userId, supabase, resolvedPlan);

    let conversationsUsed = 0;
    if (resolvedPlan.monthlyConversations !== null) {
        const rows = await loadQuotaRows(supabase, userId);
        conversationsUsed = countSessionsInMonth(rows, getCalendarMonthStart());
    }

    const conversationLimit = resolvedPlan.monthlyConversations;
    return {
        tier: resolvedPlan.tier,
        planName: resolvedPlan.name,
        mentorLimit: capacity.mentorLimit,
        mentorsUsed: capacity.mentorsUsed,
        mentorsRemaining: capacity.remaining,
        conversationLimit,
        conversationsUsed,
        conversationsRemaining:
            conversationLimit === null ? null : Math.max(0, conversationLimit - conversationsUsed),
    };
};
