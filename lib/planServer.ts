import { auth } from "@clerk/nextjs/server";
import { PLANS, type PlanDefinition, type PlanTier } from "./plans";

/**
 * Server-only plan lookup. Clerk remains the source of truth for entitlements:
 * - `pro_learner` -> Pro Learner
 * - `core_learner` (or legacy `10_mentor_limit` feature) -> Core Learner
 * - everything else (free / `3_mentor_limit`) -> Basic Plan
 */
export const getCurrentPlan = async (): Promise<PlanDefinition> => {
    const { userId, has } = await auth();
    if (!userId) return PLANS.basic;

    let tier: PlanTier = "basic";
    if (has({ plan: "pro_learner" })) {
        tier = "pro";
    } else if (has({ plan: "core_learner" }) || has({ feature: "10_mentor_limit" })) {
        tier = "core";
    }
    return PLANS[tier];
};
