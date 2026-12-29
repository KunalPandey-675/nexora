'use client';

import { useEffect, useRef, useState } from 'react'
import { cn } from "@/lib/utils";
import { vapi } from "@/lib/vapi.sdk";
import Image from "next/image";
import Lottie, { LottieRefCurrentProps } from "lottie-react";
import soundwaves from '@/constants/soundwaves.json'
import { addToSessionHistory } from "@/lib/actions/mentor.actions";
import { startMentorSession } from "@/lib/actions/voice.actions";
import { BookAudio } from 'lucide-react';
import { errorLogger } from '@/lib/errorLogger';

enum CallStatus {
    INACTIVE = 'INACTIVE',
    CONNECTING = 'CONNECTING',
    ACTIVE = 'ACTIVE',
    FINISHED = 'FINISHED',
}

const MentorComponent = ({ mentorId, name, userName, userImage }: MentorComponentProps) => {
    const [callStatus, setCallStatus] = useState<CallStatus>(CallStatus.INACTIVE);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [messages, setMessages] = useState<SavedMessage[]>([]);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const lottieRef = useRef<LottieRefCurrentProps>(null);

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
        const onCallStart = () => setCallStatus(CallStatus.ACTIVE);

        const onCallEnd = () => {
            setCallStatus(CallStatus.FINISHED);
            addToSessionHistory(mentorId).catch((error) => {
                errorLogger.error('Failed to record session history', error instanceof Error ? error : new Error(String(error)), { mentorId });
            });
        }

        const onMessage = (message: Message) => {
            if (message.type === 'transcript' && message.transcriptType === 'final') {
                const newMessage = { role: message.role, content: message.transcript }
                setMessages((prev) => [newMessage, ...prev])
            }
        }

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
            setErrorMessage('Voice session error. Please try again.');
            setCallStatus(CallStatus.FINISHED);
        };

        const onStartProgress = (event: { stage: string; status: string; metadata?: Record<string, unknown> }) => {
            console.log('[vapi] start-progress:', event.stage, event.status, event.metadata ?? '');
        };

        const onStartFailed = (event: { stage: string; error: string; context?: Record<string, unknown> }) => {
            console.error('[vapi] call-start-failed:', event);
            setErrorMessage('Could not start the voice session. Please try again.');
            setCallStatus(CallStatus.FINISHED);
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
    }, [mentorId, name]);

    const toggleMicrophone = () => {
        const isMuted = vapi.isMuted();
        vapi.setMuted(!isMuted);
        setIsMuted(!isMuted)
    }

    const handleCall = async () => {
        setErrorMessage(null)
        setCallStatus(CallStatus.CONNECTING)

        try {
            // The call (and its assistant config) is created server-side; the browser
            // only receives short-lived join details, never a Vapi API key.
            const result = await startMentorSession(mentorId);
            if (!result.ok) {
                setErrorMessage(result.error);
                setCallStatus(CallStatus.FINISHED);
                return;
            }

            await vapi.reconnect(result.webCall as Parameters<typeof vapi.reconnect>[0]);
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
                            'rounded-xl py-3 cursor-pointer transition-all duration-300 w-full text-white font-semibold text-sm',
                            callStatus === CallStatus.ACTIVE
                                ? 'bg-red-600 hover:bg-red-700'
                                : 'bg-cta hover:bg-cta/90',
                            callStatus === CallStatus.CONNECTING && 'animate-pulse opacity-80 pointer-events-none'
                        )}
                        onClick={callStatus === CallStatus.ACTIVE ? handleDisconnect : handleCall}
                    >
                        {callStatus === CallStatus.ACTIVE
                            ? "End Session"
                            : callStatus === CallStatus.CONNECTING
                                ? 'Connecting...'
                                : 'Start Session'
                        }
                    </button>
                </div>
            </section>

            {errorMessage && (
                <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm break-words text-red-600">
                    Voice session error: {errorMessage}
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
        </section>
    )
}

export default MentorComponent