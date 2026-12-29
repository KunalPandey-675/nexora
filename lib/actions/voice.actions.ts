"use server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseClient } from "../supabase";
import { configureAssistant } from "../utils";
import { errorLogger } from "../errorLogger";
import { checkRateLimit } from "../rateLimit";
import { IdSchema, STYLES, SUBJECTS, VOICES, sanitizePromptText } from "../validation";
import { MAX_PLAYS_PER_MENTOR, countUsedSessions, remainingPlays } from "../sessionConfig";

const VAPI_WEB_CALL_URL = "https://api.vapi.ai/call/web";

type SupabaseClient = ReturnType<typeof createSupabaseClient>;

const loadPlayRows = async (supabase: SupabaseClient, userId: string, mentorId: string) => {
    const { data, error } = await supabase
        .from("session_history")
        .select("id, status, created_at")
        .eq("user_id", userId)
        .eq("mentor_id", mentorId)
        .in("status", ["reserved", "active", "completed", "expired"]);

    if (error) throw error;
    return (data ?? []) as { id: string; status: string; created_at: string }[];
};

/**
 * Creates a Vapi web call server-side with the private API key and returns only
 * the short-lived join details the browser needs.
 *
 * Also reserves one of the user's plays for this mentor. The reservation holds a
 * slot while the call connects; activateSession consumes it and cancelSession
 * releases it if the connection never succeeds.
 */
export const startMentorSession = async (mentorId: string): Promise<StartMentorSessionResult> => {
    let reservedId: string | null = null;
    let supabase: SupabaseClient | null = null;
    let userId = "";

    const cancelReservation = async () => {
        if (!reservedId || !supabase) return;
        try {
            await supabase.from("session_history").update({ status: "cancelled" }).eq("id", reservedId);
        } catch (error) {
            errorLogger.error("Failed to release session reservation", error instanceof Error ? error : new Error(String(error)), { sessionId: reservedId });
        }
        reservedId = null;
    };

    try {
        const authResult = await auth();
        userId = authResult.userId ?? "";
        if (!userId) {
            return { ok: false, error: "You must be signed in to start a session." };
        }

        if (!checkRateLimit(`startSession:${userId}`, 10, 60_000)) {
            return { ok: false, error: "Too many session start attempts. Please wait a moment and try again." };
        }

        const parsedId = IdSchema.safeParse(mentorId);
        if (!parsedId.success) {
            return { ok: false, error: "Invalid mentor." };
        }

        supabase = createSupabaseClient();
        const { data: mentor, error } = await supabase
            .from("mentors")
            .select("id, subject, topic, voice, style, duration")
            .eq("id", parsedId.data)
            .maybeSingle();

        if (error) {
            errorLogger.error("Failed to load mentor for session", error, { mentorId: parsedId.data, userId });
            return { ok: false, error: "Unable to load this mentor. Please try again." };
        }

        if (!mentor) {
            return { ok: false, error: "Mentor not found." };
        }

        const apiKey = process.env.VAPI_API_KEY;
        if (!apiKey) {
            errorLogger.critical("VAPI_API_KEY is not configured; voice sessions are unavailable.");
            return { ok: false, error: "Voice sessions are temporarily unavailable. Please try again later." };
        }

        // ---- play quota -----------------------------------------------------
        const existingRows = await loadPlayRows(supabase, userId, mentor.id);
        if (countUsedSessions(existingRows) >= MAX_PLAYS_PER_MENTOR) {
            return { ok: false, error: `You've used all ${MAX_PLAYS_PER_MENTOR} sessions with this mentor.` };
        }

        const rawDuration = Number(mentor.duration);
        const durationMinutes = Number.isFinite(rawDuration) ? Math.min(480, Math.max(1, Math.round(rawDuration))) : 10;

        const { data: reserved, error: reserveError } = await supabase
            .from("session_history")
            .insert({
                mentor_id: mentor.id,
                user_id: userId,
                status: "reserved",
                planned_seconds: durationMinutes * 60,
            })
            .select("id")
            .single();

        if (reserveError || !reserved) {
            errorLogger.error("Failed to reserve mentor session", reserveError ?? new Error("No data returned"), { mentorId: mentor.id, userId });
            return { ok: false, error: "Unable to start the voice session. Please try again." };
        }
        reservedId = reserved.id as string;

        // Re-count after inserting so two parallel starts can never exceed the cap.
        const rowsAfterReserve = await loadPlayRows(supabase, userId, mentor.id);
        const usedNow = countUsedSessions(rowsAfterReserve);
        if (usedNow > MAX_PLAYS_PER_MENTOR) {
            await cancelReservation();
            return { ok: false, error: `You've used all ${MAX_PLAYS_PER_MENTOR} sessions with this mentor.` };
        }

        // Legacy rows may contain values outside the current enums; fall back safely.
        const subject = (SUBJECTS as readonly string[]).includes(mentor.subject) ? mentor.subject : "other";
        const style = (STYLES as readonly string[]).includes(mentor.style) ? mentor.style : "casual";
        const voice = (VOICES as readonly string[]).includes(mentor.voice) ? mentor.voice : "female";
        const topic = sanitizePromptText(mentor.topic ?? "", 200) || "general learning";

        const assistant = configureAssistant(voice, style, durationMinutes);

        const response = await fetch(VAPI_WEB_CALL_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                assistant,
                assistantOverrides: {
                    variableValues: { subject, topic, style, duration: String(durationMinutes) },
                    clientMessages: ["transcript"],
                    serverMessages: [],
                },
            }),
            cache: "no-store",
        });

        if (!response.ok) {
            const responseText = await response.text().catch(() => "");
            errorLogger.error("Failed to create Vapi web call", new Error(`Vapi responded with ${response.status}`), {
                status: response.status,
                body: responseText.slice(0, 500),
                mentorId: mentor.id,
            });
            await cancelReservation();
            return { ok: false, error: "Unable to start the voice session. Please try again." };
        }

        const call = (await response.json()) as VapiWebCallResponse;
        const webCallUrl = call?.webCallUrl ?? call?.transport?.callUrl;
        if (typeof webCallUrl !== "string" || !webCallUrl) {
            errorLogger.error("Vapi web call response did not include a join URL", undefined, {
                mentorId: mentor.id,
                callId: call?.id,
            });
            await cancelReservation();
            return { ok: false, error: "Unable to start the voice session. Please try again." };
        }

        return {
            ok: true,
            sessionId: reservedId,
            remaining: remainingPlays(usedNow),
            webCall: {
                id: call.id,
                webCallUrl,
                transport: {
                    callToken: call.transport?.callToken,
                    videoRecordingStartMode: call.transport?.videoRecordingStartMode,
                },
                artifactPlan: {
                    videoRecordingEnabled: Boolean(call.artifactPlan?.videoRecordingEnabled),
                },
                assistant: {
                    voice: { provider: call.assistant?.voice?.provider },
                },
            },
        };
    } catch (error) {
        errorLogger.error("Error in startMentorSession action", error instanceof Error ? error : new Error(String(error)), { mentorId, userId });
        await cancelReservation();
        return { ok: false, error: "Unable to start the voice session. Please try again." };
    }
};
