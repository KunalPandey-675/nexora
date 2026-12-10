// Clerk authentication

import { createClerkClient } from '@clerk/backend';
import { logger } from './logger';

const clerk = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY!
});

export async function verifyClerkToken(token: string): Promise<{ userId: string }> {
  try {
    const session = await clerk.verifyToken(token);
    return { userId: session.sub };
  } catch (error) {
    logger.error('Clerk token verification failed', error instanceof Error ? error : String(error));
    throw new Error('Invalid token');
  }
}
