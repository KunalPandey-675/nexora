"use server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseClient } from "../supabase";
import { configureAssistant } from "../utils";
import { errorLogger } from "../errorLogger";
import { checkRateLimit } from "../rateLimit";
import { IdSchema, STYLES, SUBJECTS, VOICES, sanitizePromptText } from "../validation";

const VAPI_WEB_CALL_URL = "https://api.vapi.ai/call/web";

/**
 * Creates a Vapi web call server-side with the private API key and returns only
 * the short-lived join details the browser needs.
 *
 * Keeping the key and the assistant configuration on the server means the
 * client cannot start calls with arbitrary prompts/voices or read the key.
 */
export const startMentorSession = async (mentorId: string): Promise<StartMentorSessionResult> => {
    try {
        const { userId } = await auth();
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

        const supabase = createSupabaseClient();
        const { data: mentor, error } = await supabase
            .from("mentors")
            .select("id, subject, topic, voice, style")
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

        // Legacy rows may contain values outside the current enums; fall back safely.
        const subject = (SUBJECTS as readonly string[]).includes(mentor.subject) ? mentor.subject : "other";
        const style = (STYLES as readonly string[]).includes(mentor.style) ? mentor.style : "casual";
        const voice = (VOICES as readonly string[]).includes(mentor.voice) ? mentor.voice : "female";
        const topic = sanitizePromptText(mentor.topic ?? "", 200) || "general learning";

        const assistant = configureAssistant(voice, style);

        const response = await fetch(VAPI_WEB_CALL_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                assistant,
                assistantOverrides: {
                    variableValues: { subject, topic, style },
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
            return { ok: false, error: "Unable to start the voice session. Please try again." };
        }

        const call = (await response.json()) as VapiWebCallResponse;
        const webCallUrl = call?.webCallUrl ?? call?.transport?.callUrl;
        if (typeof webCallUrl !== "string" || !webCallUrl) {
            errorLogger.error("Vapi web call response did not include a join URL", undefined, {
                mentorId: mentor.id,
                callId: call?.id,
            });
            return { ok: false, error: "Unable to start the voice session. Please try again." };
        }

        return {
            ok: true,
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
        errorLogger.error("Error in startMentorSession action", error instanceof Error ? error : new Error(String(error)), { mentorId });
        return { ok: false, error: "Unable to start the voice session. Please try again." };
    }
};
