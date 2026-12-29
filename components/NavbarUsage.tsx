"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Infinity as InfinityIcon, Users, MessageSquare } from "lucide-react";
import { getUsageSummary } from "@/lib/actions/mentor.actions";
import { USAGE_CHANGED_EVENT } from "@/lib/sessionConfig";
import { cn } from "@/lib/utils";

const UtilizationPill = ({ label, unlimited, remaining, limit, icon: Icon }: {
    label: string;
    unlimited: boolean;
    remaining: number | null;
    limit: number | null;
    icon: typeof Users;
}) => {
    const empty = !unlimited && (remaining ?? 0) <= 0;
    return (
        <span
            title={`${label}: ${unlimited ? "unlimited" : `${remaining} of ${limit} remaining`}`}
            className={cn(
                "inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold",
                empty ? "text-amber-700" : "text-text-secondary"
            )}
        >
            <Icon className="size-3.5 text-accent-blue" aria-hidden />
            {unlimited ? (
                <>
                    <InfinityIcon className="size-3.5" aria-label="unlimited" />
                    <span>{label}</span>
                </>
            ) : (
                <span>
                    {remaining}/{limit} {label}
                </span>
            )}
        </span>
    );
};

const NavbarUsage = ({ className }: { className?: string }) => {
    const pathname = usePathname();
    const [usage, setUsage] = useState<UsageSummary | null>(null);

    const refresh = useCallback(async () => {
        try {
            const next = await getUsageSummary();
            setUsage(next);
        } catch {
            // Keep the last known counters if the refresh fails.
        }
    }, []);

    useEffect(() => {
        // Refresh on route changes; state updates when the request settles.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void refresh();
    }, [refresh, pathname]);

    useEffect(() => {
        const onChange = () => void refresh();
        const onFocus = () => void refresh();
        window.addEventListener(USAGE_CHANGED_EVENT, onChange);
        window.addEventListener("focus", onFocus);
        return () => {
            window.removeEventListener(USAGE_CHANGED_EVENT, onChange);
            window.removeEventListener("focus", onFocus);
        };
    }, [refresh]);

    if (!usage) return null;

    const mentorsUnlimited = usage.mentorLimit === null;
    const chatsUnlimited = usage.conversationLimit === null;
    const atMentorLimit = !mentorsUnlimited && (usage.mentorsRemaining ?? 0) <= 0;
    const atChatLimit = !chatsUnlimited && (usage.conversationsRemaining ?? 0) <= 0;

    return (
        <Link
            href="/subscriptions"
            aria-label={`${usage.planName} usage — view plans`}
            className={cn(
                "inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full border border-border-subtle bg-surface-raised px-3 py-1.5 transition-colors hover:border-border-default hover:bg-surface-sunken/60",
                className
            )}
        >
            <span
                className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                    usage.tier === "pro"
                        ? "bg-gradient-to-r from-amber-200 to-amber-400 text-amber-950"
                        : usage.tier === "core"
                            ? "bg-gradient-to-r from-slate-200 to-slate-300 text-slate-800"
                            : "bg-slate-100 text-slate-600"
                )}
            >
                {usage.tier}
            </span>
            <UtilizationPill
                label="mentors"
                unlimited={mentorsUnlimited}
                remaining={usage.mentorsRemaining}
                limit={usage.mentorLimit}
                icon={Users}
            />
            <span className="h-3 w-px bg-border-subtle" aria-hidden />
            <UtilizationPill
                label="chats"
                unlimited={chatsUnlimited}
                remaining={usage.conversationsRemaining}
                limit={usage.conversationLimit}
                icon={MessageSquare}
            />
            {(atMentorLimit || atChatLimit) && (
                <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    Limit
                </span>
            )}
        </Link>
    );
};

export default NavbarUsage;
