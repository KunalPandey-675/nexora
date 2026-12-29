import { Gem, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type PlanTier = "basic" | "core" | "pro";

const PLAN_STYLES: Record<PlanTier, string> = {
    basic: "border-slate-300 bg-slate-100 text-slate-700",
    // Silver for Core Learner
    core: "border-slate-400/80 bg-gradient-to-r from-slate-200 via-slate-100 to-slate-300 text-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]",
    // Gold for Pro Learner
    pro: "border-amber-500/70 bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-400 text-amber-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]",
};

interface PlanBadgeProps {
    tier: PlanTier;
    name: string;
    className?: string;
}

const PlanBadge = ({ tier, name, className }: PlanBadgeProps) => (
    <span
        className={cn(
            "inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
            PLAN_STYLES[tier],
            className
        )}
    >
        {tier === "pro" && <Sparkles className="size-3" aria-hidden />}
        {tier === "core" && <Gem className="size-3" aria-hidden />}
        {name}
    </span>
);

export default PlanBadge;
