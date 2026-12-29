'use client';

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import {
    CheckCircle2,
    FileText,
    History,
    ListChecks,
    Loader2,
    Lock,
    RotateCcw,
    Sparkles,
    Star,
    XCircle,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getSessionQuiz, getSessionSummary, getSessionTranscript } from '@/lib/actions/session.actions';
import UpgradeLock from '@/components/UpgradeLock';
import { cn } from '@/lib/utils';

interface PastSessionsProps {
    mentorName: string;
    sessions: PastSessionItem[];
    initialSessionId?: string;
    canViewTranscript?: boolean;
    canTakeQuiz?: boolean;
}

type TabId = 'summary' | 'transcript' | 'quiz';

const TABS: { id: TabId; label: string; icon: typeof Sparkles }[] = [
    { id: 'summary', label: 'AI Summary', icon: Sparkles },
    { id: 'transcript', label: 'Transcript', icon: FileText },
    { id: 'quiz', label: 'Quiz', icon: ListChecks },
];

function formatSessionDate(iso: string) {
    return new Date(iso).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function formatSpent(seconds: number | null) {
    if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) return '0';
    return String(Math.max(1, Math.round(Number(seconds) / 60)));
}

const PastSessions = ({
    mentorName,
    sessions,
    initialSessionId,
    canViewTranscript = false,
    canTakeQuiz = false,
}: PastSessionsProps) => {
    const [openId, setOpenId] = useState<string | null>(() => {
        if (!initialSessionId) return null;
        return sessions.some((session) => session.id === initialSessionId) ? initialSessionId : null;
    });

    const openSession = sessions.find((session) => session.id === openId) ?? null;

    return (
        <section className="rounded-border p-5 sm:p-6">
            <div className="flex items-start gap-3">
                <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-blue/10 text-accent-blue">
                    <History size={18} />
                </div>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-text-primary">Past Sessions</h2>
                    <p className="mt-0.5 text-sm text-text-secondary">
                        Revisit the transcript, AI summary and quiz from your earlier sessions with {mentorName}.
                    </p>
                </div>
            </div>

            {sessions.length === 0 ? (
                <p className="mt-5 rounded-xl bg-surface-sunken px-4 py-5 text-center text-sm text-text-tertiary">
                    No past sessions yet. Finish a session with {mentorName} and its transcript, summary and quiz will appear here.
                </p>
            ) : (
                <div className="mt-5 flex flex-col gap-3">
                    {sessions.map((session) => (
                        <div
                            key={session.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-raised px-4 py-3.5 transition-colors hover:border-border-default"
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-blue/8 text-accent-blue">
                                    <FileText size={17} />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-text-primary" suppressHydrationWarning>
                                        {formatSessionDate(session.created_at)}
                                    </p>
                                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-text-tertiary">
                                        <span>{formatSpent(session.duration_seconds)} min session</span>
                                        <span aria-hidden>·</span>
                                        {session.rating ? (
                                            <span className="inline-flex items-center gap-1 text-text-secondary">
                                                <Star className="size-3 fill-cta-gold text-cta-gold" />
                                                {session.rating}/5
                                            </span>
                                        ) : (
                                            <span>Not rated yet</span>
                                        )}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOpenId(session.id)}
                                className="cursor-pointer rounded-xl border border-border-default px-4 py-2 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-sunken"
                            >
                                Open
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {openSession && (
                <SessionModal
                    key={openSession.id}
                    sessionId={openSession.id}
                    mentorName={mentorName}
                    sessionDate={openSession.created_at}
                    durationLabel={`${formatSpent(openSession.duration_seconds)} min session`}
                    canViewTranscript={canViewTranscript}
                    canTakeQuiz={canTakeQuiz}
                    onClose={() => setOpenId(null)}
                />
            )}
        </section>
    );
};

interface SessionModalProps {
    sessionId: string;
    mentorName: string;
    sessionDate: string;
    durationLabel: string;
    canViewTranscript: boolean;
    canTakeQuiz: boolean;
    onClose: () => void;
}

const SessionModal = ({
    sessionId,
    mentorName,
    sessionDate,
    durationLabel,
    canViewTranscript,
    canTakeQuiz,
    onClose,
}: SessionModalProps) => {
    const [tab, setTab] = useState<TabId>('summary');

    const [transcript, setTranscript] = useState<SessionTranscriptMessage[] | null>(null);
    const [transcriptLoading, setTranscriptLoading] = useState(canViewTranscript);
    const [transcriptError, setTranscriptError] = useState<string | null>(null);

    const [summary, setSummary] = useState<SessionSummary | null>(null);
    const [summaryLoading, setSummaryLoading] = useState(true);
    const [summaryError, setSummaryError] = useState<string | null>(null);

    const [quiz, setQuiz] = useState<SessionQuiz | null>(null);
    const [quizLoading, setQuizLoading] = useState(false);
    const [quizError, setQuizError] = useState<string | null>(null);
    const [answers, setAnswers] = useState<Record<number, number>>({});
    const [submitted, setSubmitted] = useState(false);

    const loadTranscript = useCallback(async () => {
        if (!canViewTranscript) return;
        setTranscriptLoading(true);
        setTranscriptError(null);
        try {
            const result = await getSessionTranscript(sessionId);
            if (result.ok) setTranscript(result.messages);
            else setTranscriptError(result.error);
        } catch {
            setTranscriptError('Unable to load the transcript. Please try again.');
        } finally {
            setTranscriptLoading(false);
        }
    }, [sessionId, canViewTranscript]);

    const loadSummary = useCallback(async () => {
        setSummaryLoading(true);
        setSummaryError(null);
        try {
            const result = await getSessionSummary(sessionId);
            if (result.ok) setSummary(result.data);
            else setSummaryError(result.error);
        } catch {
            setSummaryError('Unable to create the summary. Please try again.');
        } finally {
            setSummaryLoading(false);
        }
    }, [sessionId]);

    const loadQuiz = useCallback(async () => {
        if (!canTakeQuiz) return;
        setQuizLoading(true);
        setQuizError(null);
        try {
            const result = await getSessionQuiz(sessionId);
            if (result.ok) {
                setQuiz(result.data);
                setAnswers({});
                setSubmitted(false);
            } else {
                setQuizError(result.error);
            }
        } catch {
            setQuizError('Unable to create the quiz. Please try again.');
        } finally {
            setQuizLoading(false);
        }
    }, [sessionId, canTakeQuiz]);

    useEffect(() => {
        // Kicks off the initial loads; state updates happen when the promises settle.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadTranscript();
        void loadSummary();
    }, [loadTranscript, loadSummary]);

    const selectTab = (next: TabId) => {
        setTab(next);
        if (next === 'quiz' && canTakeQuiz && !quiz && !quizLoading && !quizError) {
            void loadQuiz();
        }
    };

    const answeredCount = Object.keys(answers).length;
    const score = quiz
        ? quiz.questions.reduce((total, question, index) => total + (answers[index] === question.correctIndex ? 1 : 0), 0)
        : 0;

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="max-w-3xl gap-0 p-0">
                <div className="border-b border-border-subtle px-5 pt-5 sm:px-6">
                    <DialogHeader>
                        <DialogTitle>Past session</DialogTitle>
                        <DialogDescription suppressHydrationWarning>
                            {mentorName} · {formatSessionDate(sessionDate)} · {durationLabel}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="mt-4 flex gap-1" role="tablist" aria-label="Session details">
                        {TABS.map(({ id, label, icon: Icon }) => {
                            const locked =
                                (id === 'transcript' && !canViewTranscript) || (id === 'quiz' && !canTakeQuiz);
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === id}
                                    onClick={() => selectTab(id)}
                                    className={cn(
                                        '-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors sm:px-4',
                                        tab === id
                                            ? 'border-cta text-text-primary'
                                            : 'border-transparent text-text-tertiary hover:text-text-secondary'
                                    )}
                                >
                                    <Icon className="size-4" />
                                    {label}
                                    {locked && <Lock className="size-3 text-text-tertiary" aria-label="Upgrade required" />}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="max-h-[62vh] flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                    {tab === 'transcript' &&
                        (canViewTranscript ? (
                            <TranscriptTab
                                messages={transcript}
                                loading={transcriptLoading}
                                error={transcriptError}
                                mentorName={mentorName}
                                onRetry={loadTranscript}
                            />
                        ) : (
                            <UpgradeLock
                                tier="core"
                                title="Save Conversation History"
                                description="Upgrade to Core Learner to save and revisit the full transcript of every session."
                            />
                        ))}
                    {tab === 'summary' && (
                        <SummaryTab summary={summary} loading={summaryLoading} error={summaryError} onRetry={loadSummary} />
                    )}
                    {tab === 'quiz' &&
                        (canTakeQuiz ? (
                            <QuizTab
                                quiz={quiz}
                                loading={quizLoading}
                                error={quizError}
                                onRetry={loadQuiz}
                                answers={answers}
                                setAnswers={setAnswers}
                                submitted={submitted}
                                setSubmitted={setSubmitted}
                                answeredCount={answeredCount}
                                score={score}
                            />
                        ) : (
                            <UpgradeLock
                                tier="core"
                                title="AI Quizzes & Recaps"
                                description="Upgrade to Core Learner to unlock inline 5-question quizzes for every past session."
                            />
                        ))}
                </div>
            </DialogContent>
        </Dialog>
    );
};

const LoadingBlock = ({ label }: { label: string }) => (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <Loader2 className="size-6 animate-spin text-accent-blue" />
        <p className="text-sm text-text-tertiary">{label}</p>
    </div>
);

const ErrorBlock = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-surface-sunken px-4 py-8 text-center">
        <p className="text-sm text-text-secondary">{message}</p>
        <button
            type="button"
            onClick={onRetry}
            className="cursor-pointer rounded-xl border border-border-default bg-surface-raised px-4 py-2 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-sunken"
        >
            Try again
        </button>
    </div>
);

function TranscriptTab({
    messages,
    loading,
    error,
    mentorName,
    onRetry,
}: {
    messages: SessionTranscriptMessage[] | null;
    loading: boolean;
    error: string | null;
    mentorName: string;
    onRetry: () => void;
}) {
    if (loading) return <LoadingBlock label="Loading transcript…" />;
    if (error) return <ErrorBlock message={error} onRetry={onRetry} />;
    if (!messages || messages.length === 0) {
        return <p className="py-8 text-center text-sm text-text-tertiary">No transcript is available for this session.</p>;
    }

    return (
        <div className="flex flex-col gap-3">
            {messages.map((message, index) => (
                <div
                    key={index}
                    className={cn(
                        'max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                        message.role === 'assistant'
                            ? 'self-start bg-surface-sunken text-text-primary'
                            : 'self-end bg-accent-blue/10 text-text-primary'
                    )}
                >
                    <p className="mb-0.5 text-xs font-semibold text-text-tertiary">
                        {message.role === 'assistant' ? mentorName : 'You'}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                </div>
            ))}
        </div>
    );
}

function SummaryTab({
    summary,
    loading,
    error,
    onRetry,
}: {
    summary: SessionSummary | null;
    loading: boolean;
    error: string | null;
    onRetry: () => void;
}) {
    if (loading) return <LoadingBlock label="Creating your AI summary…" />;
    if (error) return <ErrorBlock message={error} onRetry={onRetry} />;
    if (!summary) return null;

    return (
        <div className="flex flex-col gap-5">
            <p className="rounded-2xl bg-surface-sunken px-4 py-3.5 text-sm leading-relaxed text-text-primary">
                {summary.overview}
            </p>

            {summary.keyPoints.length > 0 && (
                <div>
                    <h3 className="text-xs font-semibold tracking-wide text-text-tertiary uppercase">Key points</h3>
                    <ul className="mt-2.5 flex flex-col gap-2">
                        {summary.keyPoints.map((point, index) => (
                            <li key={index} className="flex items-start gap-2.5 text-sm leading-relaxed text-text-primary">
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent-blue" />
                                <span>{point}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {summary.terms.length > 0 && (
                <div>
                    <h3 className="text-xs font-semibold tracking-wide text-text-tertiary uppercase">Terms to remember</h3>
                    <dl className="mt-2.5 grid gap-2 sm:grid-cols-2">
                        {summary.terms.map((item, index) => (
                            <div key={index} className="rounded-xl border border-border-subtle px-3.5 py-2.5">
                                <dt className="text-sm font-semibold text-text-primary">{item.term}</dt>
                                <dd className="mt-0.5 text-sm text-text-secondary">{item.definition}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            )}

            {summary.nextSteps.length > 0 && (
                <div>
                    <h3 className="text-xs font-semibold tracking-wide text-text-tertiary uppercase">Next steps</h3>
                    <ol className="mt-2.5 flex list-decimal flex-col gap-2 pl-5">
                        {summary.nextSteps.map((step, index) => (
                            <li key={index} className="text-sm leading-relaxed text-text-primary">
                                {step}
                            </li>
                        ))}
                    </ol>
                </div>
            )}
        </div>
    );
}

function QuizTab({
    quiz,
    loading,
    error,
    onRetry,
    answers,
    setAnswers,
    submitted,
    setSubmitted,
    answeredCount,
    score,
}: {
    quiz: SessionQuiz | null;
    loading: boolean;
    error: string | null;
    onRetry: () => void;
    answers: Record<number, number>;
    setAnswers: Dispatch<SetStateAction<Record<number, number>>>;
    submitted: boolean;
    setSubmitted: Dispatch<SetStateAction<boolean>>;
    answeredCount: number;
    score: number;
}) {
    if (loading) return <LoadingBlock label="Creating your 5-question quiz…" />;
    if (error) return <ErrorBlock message={error} onRetry={onRetry} />;
    if (!quiz) return null;

    return (
        <div className="flex flex-col gap-4">
            {submitted ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-sunken px-4 py-3.5">
                    <p className="text-sm font-semibold text-text-primary">
                        You scored {score} / {quiz.questions.length}
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            setAnswers({});
                            setSubmitted(false);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-default bg-surface-raised px-3.5 py-2 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-sunken"
                    >
                        <RotateCcw className="size-3.5" />
                        Try again
                    </button>
                </div>
            ) : (
                <p className="text-sm text-text-secondary">Answer all {quiz.questions.length} questions and check your score.</p>
            )}

            {quiz.questions.map((question, qIndex) => (
                <div key={qIndex} className="rounded-2xl border border-border-subtle p-4">
                    <p className="text-sm font-semibold text-text-primary">
                        {qIndex + 1}. {question.question}
                    </p>
                    <div className="mt-3 flex flex-col gap-2">
                        {question.options.map((option, oIndex) => {
                            const selected = answers[qIndex] === oIndex;
                            const isCorrect = question.correctIndex === oIndex;

                            let optionClass = 'border-border-subtle hover:border-accent-blue/50 hover:bg-accent-blue/5';
                            if (submitted) {
                                if (isCorrect) optionClass = 'border-green-500 bg-green-50 text-green-900';
                                else if (selected) optionClass = 'border-red-400 bg-red-50 text-red-900';
                                else optionClass = 'border-border-subtle opacity-70';
                            } else if (selected) {
                                optionClass = 'border-accent-blue bg-accent-blue/10 text-text-primary';
                            }

                            return (
                                <button
                                    key={oIndex}
                                    type="button"
                                    disabled={submitted}
                                    onClick={() => setAnswers((prev) => ({ ...prev, [qIndex]: oIndex }))}
                                    className={cn(
                                        'flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors disabled:cursor-default',
                                        optionClass
                                    )}
                                >
                                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-semibold">
                                        {String.fromCharCode(65 + oIndex)}
                                    </span>
                                    <span className="flex-1">{option}</span>
                                    {submitted && isCorrect && <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
                                    {submitted && selected && !isCorrect && <XCircle className="mt-0.5 size-4 shrink-0" />}
                                </button>
                            );
                        })}
                    </div>
                    {submitted && (
                        <p className="mt-3 rounded-lg bg-surface-sunken px-3 py-2 text-xs leading-relaxed text-text-secondary">
                            <span className="font-semibold text-text-primary">Why: </span>
                            {question.explanation}
                        </p>
                    )}
                </div>
            ))}

            {!submitted && (
                <button
                    type="button"
                    disabled={answeredCount < quiz.questions.length}
                    onClick={() => setSubmitted(true)}
                    className="w-full cursor-pointer rounded-xl bg-cta py-3 text-sm font-semibold text-white transition-all hover:bg-cta/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {answeredCount < quiz.questions.length
                        ? `Answer all questions (${answeredCount}/${quiz.questions.length})`
                        : 'Check answers'}
                </button>
            )}
        </div>
    );
}

export default PastSessions;
