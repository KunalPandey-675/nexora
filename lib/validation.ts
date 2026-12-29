import { z } from "zod";

/** Canonical values accepted by the database and the UI. */
export const SUBJECTS = ["maths", "language", "science", "history", "coding", "economics", "other"] as const;
export const VOICES = ["male", "female"] as const;
export const STYLES = ["formal", "casual"] as const;

export type Subject = (typeof SUBJECTS)[number];
export type Voice = (typeof VOICES)[number];
export type Style = (typeof STYLES)[number];

/**
 * Mentor / bookmark ids are opaque identifiers (currently UUIDs). Restricting
 * the character set keeps them safe to embed in PostgREST filters.
 */
export const IdSchema = z
    .string()
    .min(1, "Id is required")
    .max(64, "Invalid id")
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid id");

/**
 * Strips characters with special meaning in PostgREST filter syntax and
 * collapses whitespace so the term can be safely used inside `ilike` / `or`.
 */
export const sanitizeSearchTerm = (value: string): string =>
    value
        .replace(/[^\p{L}\p{N}\s._-]/gu, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 100);

/** Normalizes free text before it is substituted into an assistant prompt. */
export const sanitizePromptText = (value: string, maxLength = 200): string =>
    value
        .replace(/[{}]/g, " ")
        .replace(/[\u0000-\u001f\u007f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxLength);
