/**
 * Shared session rules (used by both server actions and client components).
 */

/** How many times a user may take the same mentor. */
export const MAX_PLAYS_PER_MENTOR = 2;

/** A reserved session that never connects stops holding a slot after this. */
export const RESERVATION_TTL_MS = 2 * 60 * 1000;

/** Session statuses that consume one of the plays. */
export const CONSUMED_SESSION_STATUSES = ['active', 'completed', 'expired'] as const;

export const MAX_TRANSCRIPT_MESSAGES = 600;
export const MAX_TRANSCRIPT_MESSAGE_CHARS = 3000;

export type SessionStatus =
  | 'reserved'
  | 'active'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | 'expired'
  | 'legacy';

/**
 * Counts how many plays of a mentor the given session rows use up.
 * Fresh `reserved` rows count temporarily so parallel starts cannot exceed the cap.
 */
export function countUsedSessions(
  rows: { status: string; created_at?: string | null }[],
  now: number = Date.now()
): number {
  return rows.reduce((used, row) => {
    if ((CONSUMED_SESSION_STATUSES as readonly string[]).includes(row.status)) {
      return used + 1;
    }
    if (row.status === 'reserved' && row.created_at) {
      const age = now - Date.parse(row.created_at);
      if (Number.isFinite(age) && age < RESERVATION_TTL_MS) return used + 1;
    }
    return used;
  }, 0);
}

export function remainingPlays(used: number): number {
  return Math.max(0, MAX_PLAYS_PER_MENTOR - used);
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
