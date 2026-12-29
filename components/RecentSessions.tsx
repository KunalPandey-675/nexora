import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import Link from "next/link";
import { BookAudio, Clock, Star } from "lucide-react";
import { Button } from "./ui/button";

interface RecentSessionsProps {
    sessions: SessionHistoryItem[];
    limit?: number;
}

function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function formatTimeSpent(seconds: number | null) {
    if (seconds === null || seconds === undefined) return "—";
    const safe = Math.max(0, Number(seconds));
    if (safe < 60) return `${safe}s`;
    return `${Math.round(safe / 60)} min`;
}

const RecentSessions = ({ sessions, limit }: RecentSessionsProps) => {
    const rows = limit ? sessions.slice(0, limit) : sessions;

    if (!rows || rows.length === 0) {
        return (
            <article className="mentor-list">
                <div className="flex flex-col items-center justify-center gap-4 py-12">
                    <p className="text-sm text-text-tertiary">No sessions yet — your sessions will appear here</p>
                    <Link href="/mentor">
                        <Button className="rounded-xl bg-cta text-sm text-white shadow-sm transition-all duration-300 hover:bg-cta/90">
                            Explore mentors
                        </Button>
                    </Link>
                </div>
            </article>
        );
    }

    return (
        <article className="mentor-list">
            <Table>
                <TableHeader>
                    <TableRow className="border-border-subtle hover:bg-transparent">
                        <TableHead className="w-2/5 text-sm font-semibold text-text-tertiary">Mentor</TableHead>
                        <TableHead className="text-sm font-semibold text-text-tertiary">Date</TableHead>
                        <TableHead className="text-sm font-semibold text-text-tertiary">Time spent</TableHead>
                        <TableHead className="text-right text-sm font-semibold text-text-tertiary">Rating</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rows.map((session) => {
                        const mentor = session.mentor;
                        if (!mentor) return null;
                        const href = session.hasTranscript
                            ? `/mentor/${mentor.id}?session=${session.id}`
                            : `/mentor/${mentor.id}`;
                        return (
                            <TableRow key={session.id} className="border-border-subtle transition-colors duration-150 hover:bg-surface-sunken/50">
                                <TableCell>
                                    <Link href={href}>
                                        <div className="flex items-center gap-3">
                                            <div className="flex size-12 items-center justify-center rounded-xl bg-accent-blue/8 max-md:hidden">
                                                <BookAudio size={20} className="text-accent-blue" />
                                            </div>
                                            <div className="flex flex-col gap-0.5">
                                                <p className="text-base font-semibold text-text-primary">{mentor.name}</p>
                                                <p className="text-sm text-text-secondary">{mentor.topic}</p>
                                            </div>
                                        </div>
                                    </Link>
                                </TableCell>
                                <TableCell className="text-sm text-text-secondary">{formatDate(session.created_at)}</TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-1.5 text-text-secondary">
                                        <Clock size={13} />
                                        <span className="text-sm font-medium">{formatTimeSpent(session.duration_seconds)}</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    {session.rating ? (
                                        <div className="flex items-center justify-end gap-1.5 text-sm font-medium text-text-primary">
                                            <Star className="size-3.5 fill-cta-gold text-cta-gold" />
                                            {session.rating}/5
                                        </div>
                                    ) : (
                                        <div className="text-right text-sm text-text-tertiary">—</div>
                                    )}
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </article>
    );
};

export default RecentSessions;
