import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import PlanBadge from "@/components/PlanBadge";

interface UpgradeLockProps {
    title: string;
    description: string;
    /** Plan needed to unlock the feature. */
    tier: "core" | "pro";
    compact?: boolean;
    className?: string;
}

const TIER_LABEL = {
    core: "Core Learner",
    pro: "Pro Learner",
} as const;

const UpgradeLock = ({ title, description, tier, compact = false, className }: UpgradeLockProps) => (
    <div
        className={`flex items-center justify-between gap-4 rounded-2xl border border-dashed border-border-default bg-surface-sunken/60 ${
            compact ? "px-4 py-3.5" : "px-5 py-6"
        } max-sm:flex-col max-sm:items-start ${className ?? ""}`}
    >
        <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-raised text-text-tertiary shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                <Lock className="size-4" aria-hidden />
            </span>
            <div>
                <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
                    <PlanBadge tier={tier} name={TIER_LABEL[tier]} />
                </div>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-text-secondary sm:text-sm">{description}</p>
            </div>
        </div>
        <Link
            href="/subscriptions"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-cta px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-cta/90 sm:text-sm"
        >
            Upgrade
            <ArrowRight className="size-3.5" aria-hidden />
        </Link>
    </div>
);

export default UpgradeLock;
