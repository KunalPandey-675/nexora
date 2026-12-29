"use server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseClient } from "../supabase";
import { configureAssistant } from "../utils";
import { errorLogger } from "../errorLogger";
import { checkRateLimit } from "../rateLimit";
import { IdSchema, STYLES, SUBJECTS, VOICES, sanitizePromptText } from "../validation";
import { countSessionsInMonth, getCalendarMonthStart } from "../sessionConfig";
import { buildSessionAllowance, isUnlimitedPlan } from "../plans";
import { getCurrentPlan } from "../planServer";
import { loadQuotaRows } from "../quotaServer";

const VAPI_WEB_CALL_URL = "https://api.vapi.ai/call/web";

type SupabaseClient = ReturnType<typeof createSupabaseClient>;

// Quota errors share one shape so the UI can show the upgrade CTA for both limits.
const quotaError = (
    planName: string,
    code: "monthly_limit" | "mentor_limit",
    error: string
): StartMentorSessionResult => ({ ok: false, code, error: `${error} (${planName})` });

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

        // ---- conversation quota (Basic Plan: 3/month total, 2 per mentor) ---
        const plan = await getCurrentPlan();
        let quotaRows = isUnlimitedPlan(plan) ? [] : await loadQuotaRows(supabase, userId);
        if (!isUnlimitedPlan(plan)) {
            const monthStart = getCalendarMonthStart();
            const monthlyUsed = countSessionsInMonth(quotaRows, monthStart);
            const mentorUsed = countSessionsInMonth(
                quotaRows.filter((row) => row.mentor_id === mentor.id),
                monthStart
            );
            if (plan.monthlyConversations !== null && monthlyUsed >= plan.monthlyConversations) {
                return quotaError(
                    plan.name,
                    "monthly_limit",
                    `You've used all ${plan.monthlyConversations} conversations this month. Upgrade to Core Learner for unlimited conversations.`
                );
            }
            if (plan.perMentorPlays !== null && mentorUsed >= plan.perMentorPlays) {
                return quotaError(
                    plan.name,
                    "mentor_limit",
                    `You've used all ${plan.perMentorPlays} sessions with this mentor. Upgrade for unlimited conversations.`
                );
            }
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

        // Re-count after inserting so two parallel starts can never exceed a cap.
        // The newly inserted reservation counts as used, so only `> limit` is rejected.
        let allowance: SessionAllowance;
        if (isUnlimitedPlan(plan)) {
            allowance = buildSessionAllowance(plan, [], mentor.id);
        } else {
            quotaRows = await loadQuotaRows(supabase, userId);
            const monthStartNow = getCalendarMonthStart();
            const monthlyUsedNow = countSessionsInMonth(quotaRows, monthStartNow);
            const mentorUsedNow = countSessionsInMonth(
                quotaRows.filter((row) => row.mentor_id === mentor.id),
                monthStartNow
            );
            if (plan.monthlyConversations !== null && monthlyUsedNow > plan.monthlyConversations) {
                await cancelReservation();
                return quotaError(
                    plan.name,
                    "monthly_limit",
                    `You've used all ${plan.monthlyConversations} conversations this month. Upgrade to Core Learner for unlimited conversations.`
                );
            }
            if (plan.perMentorPlays !== null && mentorUsedNow > plan.perMentorPlays) {
                await cancelReservation();
                return quotaError(
                    plan.name,
                    "mentor_limit",
                    `You've used all ${plan.perMentorPlays} sessions with this mentor. Upgrade for unlimited conversations.`
                );
            }
            allowance = buildSessionAllowance(plan, quotaRows, mentor.id);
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
            allowance,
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
