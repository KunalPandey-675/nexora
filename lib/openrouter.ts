import { errorLogger } from "./errorLogger";

/**
 * Minimal OpenRouter client for the one-shot, structured AI tasks
 * (session summary + quiz). Server-only: never import from a client component.
 */

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

/** Cheapest current Gemini Flash Lite tier on OpenRouter; override with OPENROUTER_MODEL. */
export const DEFAULT_OPENROUTER_MODEL = "google/gemini-3.1-flash-lite";

type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type GenerateJsonResult<T> =
    | { ok: true; data: T; model: string }
    | { ok: false; code: "not_configured" | "upstream" | "invalid"; error: string };

interface GenerateJsonInput<T> {
    schemaName: string;
    jsonSchema: Record<string, unknown>;
    system: string;
    user: string;
    maxTokens: number;
    validate: (value: unknown) => ValidationResult<T>;
}

function extractJson(content: string): unknown {
    const trimmed = content
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```$/, "")
        .trim();

    try {
        return JSON.parse(trimmed);
    } catch {
        const start = trimmed.indexOf("{");
        const end = trimmed.lastIndexOf("}");
        if (start >= 0 && end > start) {
            return JSON.parse(trimmed.slice(start, end + 1));
        }
        throw new Error("No JSON object found in model response");
    }
}

export async function generateJson<T>(input: GenerateJsonInput<T>): Promise<GenerateJsonResult<T>> {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
        errorLogger.critical("OPENROUTER_API_KEY is not configured; AI summary and quiz are unavailable.");
        return { ok: false, code: "not_configured", error: "AI features are not configured yet." };
    }

    const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
    const siteUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";

    let includeResponseFormat = true;
    let lastError = "Could not generate content right now. Please try again.";

    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const response = await fetch(OPENROUTER_URL, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                    "HTTP-Referer": siteUrl,
                    "X-Title": "Nexora",
                },
                body: JSON.stringify({
                    model,
                    messages: [
                        { role: "system", content: input.system },
                        { role: "user", content: input.user },
                    ],
                    temperature: 0.3,
                    max_tokens: input.maxTokens,
                    ...(includeResponseFormat
                        ? {
                              response_format: {
                                  type: "json_schema",
                                  json_schema: { name: input.schemaName, strict: true, schema: input.jsonSchema },
                              },
                          }
                        : {}),
                }),
                signal: AbortSignal.timeout(60_000),
                cache: "no-store",
            });

            if (!response.ok) {
                const body = await response.text().catch(() => "");
                errorLogger.error("OpenRouter request failed", new Error(`OpenRouter responded with ${response.status}`), {
                    status: response.status,
                    model,
                    schemaName: input.schemaName,
                    body: body.slice(0, 500),
                });

                // Some models reject response_format; retry once without it.
                if (response.status === 400 && includeResponseFormat) {
                    includeResponseFormat = false;
                    continue;
                }
                if (response.status === 401 || response.status === 403 || response.status === 404) {
                    return { ok: false, code: "upstream", error: "AI generation is unavailable right now." };
                }
                lastError = "AI generation failed. Please try again later.";
                if (response.status === 429) break;
                continue;
            }

            const json = (await response.json()) as {
                choices?: { message?: { content?: string | null } }[];
                model?: string;
            };
            const content = json.choices?.[0]?.message?.content;
            if (typeof content !== "string" || !content.trim()) {
                lastError = "AI returned an empty response. Please try again.";
                continue;
            }

            let parsed: unknown;
            try {
                parsed = extractJson(content);
            } catch {
                lastError = "AI returned an invalid response. Please try again.";
                continue;
            }

            const validated = input.validate(parsed);
            if (!validated.ok) {
                errorLogger.warn("OpenRouter response failed validation", {
                    schemaName: input.schemaName,
                    error: validated.error,
                });
                lastError = "AI returned an invalid response. Please try again.";
                continue;
            }

            return { ok: true, data: validated.data, model: json.model || model };
        } catch (error) {
            lastError = "AI generation failed. Please try again.";
            errorLogger.error("OpenRouter request error", error instanceof Error ? error : new Error(String(error)), {
                model,
                schemaName: input.schemaName,
            });
        }
    }

    return { ok: false, code: "invalid", error: lastError };
}
