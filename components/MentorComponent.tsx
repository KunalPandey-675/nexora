'use client';

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { cn } from "@/lib/utils";
import { vapi } from "@/lib/vapi.sdk";
import Image from "next/image";
import Lottie, { LottieRefCurrentProps } from "lottie-react";
import soundwaves from '@/constants/soundwaves.json'
import { startMentorSession } from "@/lib/actions/voice.actions";
import { activateSession, cancelSession, completeSession, refundSession } from "@/lib/actions/session.actions";
import { BookAudio, Timer } from 'lucide-react';
import { errorLogger } from '@/lib/errorLogger';
import { MAX_PLAYS_PER_MENTOR, formatClock } from '@/lib/sessionConfig';
import ReviewDialog from '@/components/ReviewDialog';

enum CallStatus {
    INACTIVE = 'INACTIVE',
    CONNECTING = 'CONNECTING',
    ACTIVE = 'ACTIVE',
    FINISHED = 'FINISHED',
}

const MentorComponent = ({ mentorId, name, userName, userImage, duration, remainingPlays: initialRemainingPlays }: MentorComponentProps) => {
    const router = useRouter();
    const [callStatus, setCallStatus] = useState(CallStatus.INACTIVE);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [messages, setMessages] = useState<SavedMessage[]>([]);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [playsRemaining, setPlaysRemaining] = useState(initialRemainingPlays);
    const [deadline, setDeadline] = useState<number | null>(null);
    const [totalSeconds, setTotalSeconds] = useState(Math.max(1, duration) * 60);
    const [now, setNow] = useState<number>(() => Date.now());
    const [reviewSessionId, setReviewSessionId] = useState<string | null>(null);

    const lottieRef = useRef<LottieRefCurrentProps>(null);
    // A reserved session whose call has not connected yet.
    const pendingRef = useRef<{ id: string } | null>(null);
    // The connected session (deadline is in the browser's clock, corrected against the server clock).
    const sessionRef = useRef<{ id: string; deadline: number } | null>(null);
    const messagesRef = useRef<SavedMessage[]>([]);
    const hadErrorRef = useRef(false);
    const finalizeStartedRef = useRef(false);
    const milestonesRef = useRef({ half: false, wrap: false });

    useEffect(() => {
        if (lottieRef) {
            if (isSpeaking) {
                lottieRef.current?.play()
            } else {
                lottieRef.current?.stop()
            }
        }
    }, [isSpeaking, lottieRef])

    useEffect(() => {
        /** Settles the reservation/session when the call ends (or fails). */
        const finalize = async () => {
            if (finalizeStartedRef.current) return;
            finalizeStartedRef.current = true;

            const current = sessionRef.current;
            const pending = pendingRef.current;
            sessionRef.current = null;
            pendingRef.current = null;
            setDeadline(null);
            setCallStatus(CallStatus.FINISHED);

            try {
                // Never connected: release the reservation, no play is used.
                if (!current) {
                    if (pending) {
                        const result = await cancelSession(pending.id);
                        if (result.ok) setPlaysRemaining(result.remaining);
                    }
                    return;
                }

                // Connected, but ended due to an internal error: refund the play.
                if (hadErrorRef.current) {
                    const result = await refundSession(current.id);
                    if (result.ok) setPlaysRemaining(result.remaining);
                    setErrorMessage('The session ended unexpectedly, so your session credit was restored.');
                    return;
                }

                const result = await completeSession(current.id, messagesRef.current);
                if (result.ok) {
                    setPlaysRemaining(result.remaining);
                    setReviewSessionId(current.id);
                    router.refresh();
                } else {
                    setErrorMessage(result.error);
                }
            } catch (error) {
                errorLogger.error('Failed to finalise mentor session', error instanceof Error ? error : new Error(String(error)), { mentorId });
                setErrorMessage('Could not save this session. Please try again.');
            }
        };

        const onCallStart = async () => {
            const pending = pendingRef.current;
            if (!pending || sessionRef.current) return;
            try {
                const result = await activateSession(pending.id);
                if (!result.ok) {
                    hadErrorRef.current = true;
                    setErrorMessage(result.error);
                    try { vapi.stop(); } catch { /* call already ended */ }
                    return;
                }
                // Call ended while activation was in flight.
                if (finalizeStartedRef.current) return;

                // Convert the server deadline into this browser's clock.
                const serverOffset = Date.parse(result.serverNow) - Date.now();
                const localDeadline = Date.parse(result.expiresAt) - serverOffset;

                sessionRef.current = { id: pending.id, deadline: localDeadline };
                pendingRef.current = null;
                setTotalSeconds(result.durationSeconds);
                setNow(Date.now());
                setDeadline(localDeadline);
                setCallStatus(CallStatus.ACTIVE);
                setPlaysRemaining(result.remaining);
            } catch (error) {
                errorLogger.error('Failed to activate mentor session', error instanceof Error ? error : new Error(String(error)), { mentorId });
                hadErrorRef.current = true;
                setErrorMessage('Unable to start the session timer.');
                try { vapi.stop(); } catch { /* call already ended */ }
            }
        };

        const onCallEnd = () => {
            void finalize();
        };

        const onMessage = (message: Message) => {
            if (message.type === 'transcript' && message.transcriptType === 'final') {
                const newMessage: SavedMessage = { role: message.role, content: message.transcript };
                messagesRef.current = [newMessage, ...messagesRef.current];
                setMessages(messagesRef.current);
            }
        };

        const onSpeechStart = () => setIsSpeaking(true);
        const onSpeechEnd = () => setIsSpeaking(false);

        const onError = (error: Error) => {
            let details = '';
            try {
                details = typeof error === 'string' ? error : JSON.stringify(error);
            } catch {
                details = String(error);
            }
            errorLogger.error('Vapi AI error during mentor session', error instanceof Error ? error : new Error(details), { mentorId, mentorName: name, details });
            hadErrorRef.current = true;
            setErrorMessage('The session hit an internal error.');
            void finalize();
            try { vapi.stop(); } catch { /* call already ended */ }
        };

        const onStartProgress = (event: { stage: string; status: string; metadata?: Record<string, unknown> }) => {
            console.log('[vapi] start-progress:', event.stage, event.status, event.metadata ?? '');
        };

        const onStartFailed = (event: { stage: string; error: string; context?: Record<string, unknown> }) => {
            console.error('[vapi] call-start-failed:', event);
            hadErrorRef.current = true;
            setErrorMessage('Could not connect to the voice session. No session credit was used.');
            void finalize();
        };

        vapi.on('call-start', onCallStart);
        vapi.on('call-end', onCallEnd);
        vapi.on('message', onMessage);
        vapi.on('error', onError);
        vapi.on('speech-start', onSpeechStart);
        vapi.on('speech-end', onSpeechEnd);
        vapi.on('call-start-progress', onStartProgress);
        vapi.on('call-start-failed', onStartFailed);

        return () => {
            vapi.off('call-start', onCallStart);
            vapi.off('call-end', onCallEnd);
            vapi.off('message', onMessage);
            vapi.off('error', onError);
            vapi.off('speech-start', onSpeechStart);
            vapi.off('speech-end', onSpeechEnd);
            vapi.off('call-start-progress', onStartProgress);
            vapi.off('call-start-failed', onStartFailed);
        }
    }, [mentorId, name, router]);

    // Tick the countdown while a session is active.
    useEffect(() => {
        if (deadline === null) return;
        const timer = setInterval(() => setNow(Date.now()), 500);
        return () => clearInterval(timer);
    }, [deadline]);

    const remainingSeconds = deadline !== null ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;

    // Time-aware pacing hints + automatic stop at zero.
    useEffect(() => {
        if (deadline === null || remainingSeconds === null || callStatus !== CallStatus.ACTIVE) return;
        const total = Math.max(30, totalSeconds);

        if (total >= 180 && !milestonesRef.current.half && remainingSeconds <= Math.floor(total / 2)) {
            milestonesRef.current.half = true;
            try {
                vapi.send({
                    type: 'add-message',
                    message: {
                        role: 'system',
                        content: 'Time check: about half of the session time has passed. Keep the pace so the main points are covered and the lesson can finish on time.',
                    },
                });
            } catch (error) {
                errorLogger.warn('Failed to send time check to session', { mentorId, error: String(error) });
            }
        }

        const wrapAt = Math.min(90, Math.max(20, Math.floor(total * 0.2)));
        if (!milestonesRef.current.wrap && remainingSeconds <= wrapAt) {
            milestonesRef.current.wrap = true;
            const timeLeft = remainingSeconds < 60
                ? `${Math.max(5, remainingSeconds)} seconds`
                : `about ${Math.round(remainingSeconds / 60)} minute${Math.round(remainingSeconds / 60) === 1 ? '' : 's'}`;
            const wrapInstruction = remainingSeconds <= 45
                ? `Time check: only ${timeLeft} remain. Do not start anything new and do not ask questions. Give a very brief 2-3 sentence recap of the key point and then stop.`
                : `Time check: ${timeLeft} remain. Stop introducing new topics. Briefly recap the key points, ask the student if they have any final questions, and wrap up within the remaining time.`;
            try {
                vapi.send({
                    type: 'add-message',
                    message: {
                        role: 'system',
                        content: wrapInstruction,
                    },
                    triggerResponseEnabled: true,
                });
            } catch (error) {
                errorLogger.warn('Failed to send wrap-up time check to session', { mentorId, error: String(error) });
            }
        }

        if (remainingSeconds <= 0) {
            try { vapi.stop(); } catch { /* call already ended */ }
        }
    }, [deadline, remainingSeconds, callStatus, totalSeconds, mentorId]);

    const toggleMicrophone = () => {
        const isMuted = vapi.isMuted();
        vapi.setMuted(!isMuted);
        setIsMuted(!isMuted)
    }

    const handleCall = async () => {
        setErrorMessage(null);
        hadErrorRef.current = false;
        finalizeStartedRef.current = false;
        milestonesRef.current = { half: false, wrap: false };
        setCallStatus(CallStatus.CONNECTING);

        try {
            // The call (and its assistant config) is created server-side; the browser
            // only receives short-lived join details, never a Vapi API key.
            const result = await startMentorSession(mentorId);
            if (!result.ok) {
                setErrorMessage(result.error);
                setCallStatus(CallStatus.FINISHED);
                return;
            }

            pendingRef.current = { id: result.sessionId };
            setPlaysRemaining(result.remaining);
            setTotalSeconds(Math.max(1, duration) * 60);

            try {
                await vapi.reconnect(result.webCall as Parameters<typeof vapi.reconnect>[0]);
            } catch (error) {
                // Joining failed before the call connected: release the reservation.
                const pending = pendingRef.current;
                if (pending) {
                    pendingRef.current = null;
                    const cancelled = await cancelSession(pending.id).catch(() => null);
                    if (cancelled?.ok) setPlaysRemaining(cancelled.remaining);
                }
                throw error;
            }
        } catch (error) {
            errorLogger.error('Failed to start voice session', error instanceof Error ? error : new Error(String(error)), { mentorId });
            setErrorMessage('Unable to start the voice session. Please try again.');
            setCallStatus(CallStatus.FINISHED);
        }
    }

    const handleDisconnect = () => {
        setCallStatus(CallStatus.FINISHED)
        vapi.stop()
    }

    const noPlaysLeft = playsRemaining <= 0 && callStatus !== CallStatus.ACTIVE;
    const timePercent = remainingSeconds !== null && totalSeconds > 0
        ? Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100))
        : 0;
    const timerTone = remainingSeconds === null
        ? 'normal'
        : remainingSeconds <= 60
            ? 'danger'
            : remainingSeconds <= Math.min(120, totalSeconds * 0.2)
                ? 'warn'
                : 'normal';

    return (
        <section className="flex flex-col gap-6 mb-10">
            {/* Session area */}
            <section className="flex gap-6 max-sm:flex-col shrink-0">
                {/* Mentor visualizer */}
                <div className="mentor-section">
                    <div className="mentor-avatar">
                        <div
                            className={cn(
                                'absolute transition-opacity duration-700',
                                callStatus === CallStatus.FINISHED || callStatus === CallStatus.INACTIVE ? 'opacity-100' : 'opacity-0',
                                callStatus === CallStatus.CONNECTING && 'opacity-100 animate-pulse'
                            )}>
                            <BookAudio className="text-accent-blue size-[100px] max-sm:size-[60px]" />
                        </div>

                        <div className={cn('absolute transition-opacity duration-700', callStatus === CallStatus.ACTIVE ? 'opacity-100' : 'opacity-0')}>
                            <Lottie
                                lottieRef={lottieRef}
                                animationData={soundwaves}
                                autoplay={false}
                                className="mentor-lottie"
                            />
                        </div>
                    </div>
                </div>

                {/* User controls */}
                <div className="user-section">
                    <div className="user-avatar">
                        <Image src={userImage} alt={userName} width={130} height={130} className="rounded-xl" />
                        <p className="font-bold text-2xl text-text-primary">{userName}</p>
                    </div>
                    <button className="btn-mic" onClick={toggleMicrophone} disabled={callStatus !== CallStatus.ACTIVE}>
                        <Image src={isMuted ? '/icons/mic-off.svg' : '/icons/mic-on.svg'} alt="mic" width={36} height={36} />
                        <p className="max-sm:hidden text-sm text-text-secondary">
                            {isMuted ? 'Turn on microphone' : 'Turn off microphone'}
                        </p>
                    </button>
                    <button
                        className={cn(
                            'rounded-xl py-3 cursor-pointer transition-all duration-300 w-full text-white font-semibold text-sm disabled:cursor-not-allowed disabled:opacity-60',
                            callStatus === CallStatus.ACTIVE
                                ? 'bg-red-600 hover:bg-red-700'
                                : 'bg-cta hover:bg-cta/90',
                            callStatus === CallStatus.CONNECTING && 'animate-pulse pointer-events-none opacity-80'
                        )}
                        disabled={callStatus === CallStatus.CONNECTING || noPlaysLeft}
                        onClick={callStatus === CallStatus.ACTIVE ? handleDisconnect : handleCall}
                    >
                        {callStatus === CallStatus.ACTIVE
                            ? "End Session"
                            : callStatus === CallStatus.CONNECTING
                                ? 'Connecting...'
                                : noPlaysLeft
                                    ? 'No sessions left'
                                    : 'Start Session'
                        }
                    </button>
                </div>
            </section>

            {/* Timer / remaining plays */}
            {callStatus === CallStatus.ACTIVE && remainingSeconds !== null ? (
                <div className="rounded-2xl border border-border-subtle bg-surface-raised px-5 py-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                    <div className="flex items-center justify-between gap-3 text-sm font-semibold">
                        <span className="flex items-center gap-2 text-text-secondary">
                            <Timer className="size-4" />
                            Time left
                        </span>
                        <span
                            role="timer"
                            aria-live="off"
                            className={cn(
                                'font-mono text-base tabular-nums',
                                timerTone === 'danger' ? 'text-red-600' : timerTone === 'warn' ? 'text-amber-600' : 'text-text-primary'
                            )}
                        >
                            {formatClock(remainingSeconds)}
                        </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
                        <div
                            className={cn(
                                'h-full rounded-full transition-[width] duration-500 ease-linear',
                                timerTone === 'danger' ? 'bg-red-500' : timerTone === 'warn' ? 'bg-amber-500' : 'bg-accent-blue'
                            )}
                            style={{ width: `${timePercent}%` }}
                        />
                    </div>
                    <p className="mt-2 text-xs text-text-tertiary">
                        The session ends automatically when the timer reaches zero.
                    </p>
                </div>
            ) : callStatus !== CallStatus.CONNECTING && (
                <p className="text-center text-xs font-medium text-text-tertiary">
                    {playsRemaining > 0
                        ? `${playsRemaining} of ${MAX_PLAYS_PER_MENTOR} sessions left with this mentor`
                        : `You've used both sessions with this mentor`}
                </p>
            )}

            {errorMessage && (
                <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm break-words text-red-600">
                    {errorMessage}
                </p>
            )}

            {/* Transcript */}
            <section className="transcript">
                <div className="transcript-message no-scrollbar">
                    {messages.map((message, index) => {
                        if (message.role === 'assistant') {
                            return (
                                <p key={index} className="max-sm:text-sm text-text-primary">
                                    {name.split(' ')[0].replace(/[.,]/g, '')}: {message.content}
                                </p>
                            )
                        } else {
                            return (
                                <p key={index} className="text-accent-blue max-sm:text-sm">
                                    {userName}: {message.content}
                                </p>
                            )
                        }
                    })}
                </div>
            </section>

            <ReviewDialog
                key={reviewSessionId ?? 'closed'}
                open={reviewSessionId !== null}
                onOpenChange={(open) => { if (!open) setReviewSessionId(null); }}
                sessionId={reviewSessionId}
                mentorName={name.split(' ')[0].replace(/[.,]/g, '')}
            />
        </section>
    )
}

export default MentorComponent
