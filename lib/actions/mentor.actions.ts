"use server"
import { auth } from "@clerk/nextjs/server"
import { createSupabaseClient } from "../supabase";
import { revalidatePath } from "next/cache";
import { errorLogger } from "../errorLogger";
import { z } from "zod";
import { enforceRateLimit } from "../rateLimit";
import { headers } from "next/headers";
import { IdSchema, STYLES, SUBJECTS, VOICES, sanitizeSearchTerm } from "../validation";

// Validation schemas
const CreateMentorSchema = z.object({
    name: z.string().trim().min(2, "Mentor name must be at least 2 characters").max(100, "Mentor name must be at most 100 characters"),
    subject: z.enum(SUBJECTS, "Invalid subject"),
    topic: z.string().trim().min(1, "Topic is required").max(200, "Topic must be at most 200 characters"),
    voice: z.enum(VOICES, "Invalid voice"),
    style: z.enum(STYLES, "Invalid teaching style"),
    duration: z.number().int().min(1, "Duration must be at least 1 minute").max(480, "Duration must be at most 8 hours"),
});

const GetAllMentorsSchema = z.object({
    limit: z.number().int().min(1).max(100).optional().default(10),
    page: z.number().int().min(1).max(10_000).optional().default(1),
    subject: z.union([z.string(), z.array(z.string())]).optional(),
    topic: z.union([z.string(), z.array(z.string())]).optional(),
});

const firstString = (value: string | string[] | undefined): string | undefined => {
    const raw = Array.isArray(value) ? value[0] : value;
    return raw ? raw : undefined;
};

/**
 * Plan/subscription check shared by the create page and the create action.
 * Returns true when the user is allowed to create another mentor.
 */
const hasMentorCapacity = async (userId: string): Promise<boolean> => {
    const { has } = await auth();

    if (has({ plan: 'pro_learner' })) {
        return true;
    }

    let limit = 0;
    if (has({ feature: '3_mentor_limit' })) {
        limit = 3;
    } else if (has({ feature: '10_mentor_limit' })) {
        limit = 10;
    }

    const supabase = createSupabaseClient();
    const { count, error } = await supabase
        .from('mentors')
        .select('id', { count: 'exact', head: true })
        .eq('author', userId);

    if (error) {
        errorLogger.error('Failed to count user mentors', error, { userId });
        throw new Error("Unable to verify your plan limits. Please try again.");
    }

    return (count ?? 0) < limit;
};

export const createMentor = async (formData: CreateMentor) => {
    try {
        const { userId: author } = await auth();
        if (!author) {
            errorLogger.warn('Unauthorized createMentor attempt', { action: 'createMentor' });
            throw new Error("You must be logged in to create a mentor");
        }

        enforceRateLimit(`createMentor:${author}`, 10, 60_000);

        const validatedData = CreateMentorSchema.parse(formData);

        // Enforce subscription limits server-side; the create page only hides the form.
        const canCreate = await hasMentorCapacity(author);
        if (!canCreate) {
            throw new Error("You've reached your mentor limit. Upgrade your plan to create more mentors.");
        }

        const supabase = createSupabaseClient();
        const { data, error } = await supabase
            .from('mentors')
            .insert({ ...validatedData, author })
            .select()

        if (error || !data || !data[0]) {
            errorLogger.error('Failed to create mentor in database', error || new Error('No data returned'), { author });
            throw new Error("Failed to create a mentor. Please try again.");
        }

        errorLogger.info('Mentor created successfully', { mentorId: data[0].id, author });
        revalidatePath('/mentor');
        return data[0];
    } catch (error) {
        if (error instanceof z.ZodError) {
            const errorMessages = error.issues.map(issue => issue.message).join(', ');
            errorLogger.warn('Validation error in createMentor', { errors: error.issues });
            throw new Error(`Validation failed: ${errorMessages}`);
        }
        errorLogger.error('Error in createMentor action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Failed to create a mentor. Please try again.");
    }
}

export const getAllMentors = async ({ limit = 10, page = 1, subject, topic }: GetAllMentors) => {
    try {
        const validatedParams = GetAllMentorsSchema.parse({ limit, page, subject, topic });

        // Public library; cap request rate per client IP as a best-effort DoS guard.
        const requestHeaders = await headers();
        const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
        enforceRateLimit(`getAllMentors:${ip}`, 120, 60_000);

        const supabase = createSupabaseClient();
        const subjectTerm = sanitizeSearchTerm(firstString(validatedParams.subject) ?? "");
        const topicTerm = sanitizeSearchTerm(firstString(validatedParams.topic) ?? "");

        let query = supabase.from('mentors').select();

        if (subjectTerm && topicTerm) {
            query = query
                .ilike('subject', `%${subjectTerm}%`)
                .or(`topic.ilike.%${topicTerm}%,name.ilike.%${topicTerm}%`);
        } else if (subjectTerm) {
            query = query.ilike('subject', `%${subjectTerm}%`);
        } else if (topicTerm) {
            query = query.or(`topic.ilike.%${topicTerm}%,name.ilike.%${topicTerm}%`);
        }

        query = query.order('created_at', { ascending: false });
        query = query.range((validatedParams.page - 1) * validatedParams.limit, validatedParams.page * validatedParams.limit - 1);

        const { data: mentors, error } = await query;

        if (error) {
            errorLogger.error('Failed to fetch mentors', error, { validatedParams });
            throw new Error("Failed to load mentors. Please try again.");
        }

        return mentors ?? [];
    } catch (error) {
        if (error instanceof z.ZodError) {
            const errorMessages = error.issues.map(issue => issue.message).join(', ');
            errorLogger.warn('Validation error in getAllMentors', { errors: error.issues });
            throw new Error(`Invalid parameters: ${errorMessages}`);
        }
        errorLogger.error('Error in getAllMentors action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Failed to load mentors. Please try again.");
    }
}

export const getMentor = async (id: string) => {
    try {
        const parsedId = IdSchema.safeParse(id);
        if (!parsedId.success) return null;
        const validId = parsedId.data;
        const supabase = createSupabaseClient()
        const { data, error } = await supabase
            .from('mentors')
            .select()
            .eq("id", validId)
            .maybeSingle()

        if (error) {
            errorLogger.error('Failed to fetch mentor', error, { mentorId: validId });
            throw new Error("Failed to load mentor. Please try again.");
        }

        return data ?? null;
    } catch (error) {
        errorLogger.error('Error in getMentor action', error instanceof Error ? error : new Error(String(error)), { mentorId: id });
        throw error instanceof Error ? error : new Error("Failed to load mentor. Please try again.");
    }
}

export const addToSessionHistory = async (mentorId: string) => {
    try {
        const { userId } = await auth();
        if (!userId) {
            errorLogger.warn('Unauthorized addToSessionHistory attempt', { action: 'addToSessionHistory' });
            throw new Error("You must be logged in to save session history");
        }

        const parsedMentorId = IdSchema.safeParse(mentorId);
        if (!parsedMentorId.success) throw new Error("Invalid mentor id");
        const validMentorId = parsedMentorId.data;
        enforceRateLimit(`sessionHistory:${userId}`, 20, 60_000);

        const supabase = createSupabaseClient()
        const { data, error } = await supabase.from('session_history').insert({
            mentor_id: validMentorId,
            user_id: userId,
        })

        if (error) {
            errorLogger.error('Failed to add session to history', error, { mentorId: validMentorId, userId });
            throw new Error("Failed to save session history. Please try again.");
        }

        return data;
    } catch (error) {
        errorLogger.error('Error in addToSessionHistory action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Failed to save session history. Please try again.");
    }
}

/** Always scoped to the signed-in user — never accepts a client-supplied user id. */
export const getUserSessions = async (limit = 10) => {
    try {
        const { userId } = await auth();
        if (!userId) {
            throw new Error("You must be logged in to view session history");
        }

        const safeLimit = z.number().int().min(1).max(100).parse(limit);
        const supabase = createSupabaseClient()
        const { data, error } = await supabase
            .from("session_history")
            .select(`mentors:mentor_id(*)`)
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(safeLimit)

        if (error) {
            errorLogger.error('Failed to fetch user sessions', error, { userId, limit: safeLimit });
            throw new Error("Failed to load session history. Please try again.");
        }

        return (data ?? []).map(({ mentors }) => mentors).filter(Boolean);
    } catch (error) {
        errorLogger.error('Error in getUserSessions action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Failed to load session history. Please try again.");
    }
}

/** Always scoped to the signed-in user — never accepts a client-supplied user id. */
export const getUserMentors = async () => {
    try {
        const { userId } = await auth();
        if (!userId) {
            throw new Error("You must be logged in to view your mentors");
        }

        const supabase = createSupabaseClient()
        const { data, error } = await supabase.from("mentors").select().eq('author', userId).order('created_at', { ascending: false })

        if (error) {
            errorLogger.error('Failed to fetch user mentors', error, { userId });
            throw new Error("Failed to load your mentors. Please try again.");
        }

        return data ?? [];
    } catch (error) {
        errorLogger.error('Error in getUserMentors action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Failed to load your mentors. Please try again.");
    }
}

export const getUserPlan = async () => {
    const { userId, has } = await auth()
    if (!userId) {
        return { name: 'Basic Plan', isFinal: false }
    }

    if (has({ plan: 'pro_learner' })) {
        return { name: 'Pro Learner', isFinal: true }
    } else if (has({ plan: 'core_learner' })) {
        return { name: 'Core Learner', isFinal: false }
    } else {
        return { name: 'Basic Plan', isFinal: false }
    }
}

export const newMentorPermissions = async () => {
    try {
        const { userId } = await auth()

        if (!userId) {
            errorLogger.warn('Unauthorized newMentorPermissions attempt', { action: 'newMentorPermissions' });
            throw new Error("You must be logged in to check mentor permissions");
        }

        return await hasMentorCapacity(userId);
    } catch (error) {
        errorLogger.error('Error in newMentorPermissions action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Unable to check your plan limits. Please try again.");
    }
}

export const addBookmark = async (mentorId: string) => {
    try {
        const { userId } = await auth();
        if (!userId) {
            errorLogger.warn('Unauthorized addBookmark attempt', { action: 'addBookmark' });
            throw new Error("You must be logged in to bookmark a mentor");
        }

        const parsedMentorId = IdSchema.safeParse(mentorId);
        if (!parsedMentorId.success) throw new Error("Invalid mentor id");
        const validMentorId = parsedMentorId.data;
        enforceRateLimit(`bookmark:${userId}`, 30, 60_000);

        const supabase = createSupabaseClient();
        const { data, error } = await supabase.from("bookmarks").insert({
            mentor_id: validMentorId,
            user_id: userId,
        });

        if (error) {
            errorLogger.error('Failed to add bookmark', error, { mentorId: validMentorId, userId });
            throw new Error("Failed to add bookmark. Please try again.");
        }

        revalidatePath('/mentor');
        revalidatePath('/profile');
        return data;
    } catch (error) {
        errorLogger.error('Error in addBookmark action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Failed to add bookmark. Please try again.");
    }
};

export const removeBookmark = async (mentorId: string) => {
    try {
        const { userId } = await auth();
        if (!userId) {
            errorLogger.warn('Unauthorized removeBookmark attempt', { action: 'removeBookmark' });
            throw new Error("You must be logged in to remove bookmarks");
        }

        const parsedMentorId = IdSchema.safeParse(mentorId);
        if (!parsedMentorId.success) throw new Error("Invalid mentor id");
        const validMentorId = parsedMentorId.data;
        enforceRateLimit(`bookmark:${userId}`, 30, 60_000);

        const supabase = createSupabaseClient();
        const { data, error } = await supabase
            .from("bookmarks")
            .delete()
            .eq("mentor_id", validMentorId)
            .eq("user_id", userId);

        if (error) {
            errorLogger.error('Failed to remove bookmark', error, { mentorId: validMentorId, userId });
            throw new Error("Failed to remove bookmark. Please try again.");
        }

        revalidatePath('/mentor');
        revalidatePath('/profile');
        return data;
    } catch (error) {
        errorLogger.error('Error in removeBookmark action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Failed to remove bookmark. Please try again.");
    }
};

/** Always scoped to the signed-in user — never accepts a client-supplied user id. */
export const getBookmarkedMentors = async () => {
    try {
        const { userId } = await auth();
        if (!userId) {
            throw new Error("You must be logged in to view bookmarks");
        }

        const supabase = createSupabaseClient();
        const { data, error } = await supabase
            .from("bookmarks")
            .select(`mentors:mentor_id (*)`)
            .eq("user_id", userId);

        if (error) {
            errorLogger.error('Failed to fetch bookmarked mentors', error, { userId });
            throw new Error("Failed to load bookmarks. Please try again.");
        }

        return (data ?? []).map(({ mentors }) => mentors).filter(Boolean);
    } catch (error) {
        errorLogger.error('Error in getBookmarkedMentors action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Failed to load bookmarks. Please try again.");
    }
};

/** Always scoped to the signed-in user — never accepts a client-supplied user id. */
export const getBookmarkedMentorIds = async (): Promise<string[]> => {
    try {
        const { userId } = await auth();
        if (!userId) {
            return [];
        }

        const supabase = createSupabaseClient();
        const { data, error } = await supabase
            .from("bookmarks")
            .select("mentor_id")
            .eq("user_id", userId);

        if (error) {
            errorLogger.error('Failed to fetch bookmarked mentor IDs', error, { userId });
            throw new Error("Failed to load bookmarks. Please try again.");
        }

        return (data ?? []).map(({ mentor_id }) => mentor_id);
    } catch (error) {
        errorLogger.error('Error in getBookmarkedMentorIds action', error instanceof Error ? error : new Error(String(error)));
        throw error instanceof Error ? error : new Error("Failed to load bookmarks. Please try again.");
    }
};
