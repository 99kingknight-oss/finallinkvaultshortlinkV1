import { cookies } from 'next/headers';
import { redis, K, User } from './redis';
import { customAlphabet } from 'nanoid';

const SESSION_COOKIE = 'lv_token';
const SESSION_TTL = 60 * 60 * 24 * 7;
const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 32);

export async function getSession(): Promise<User | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const userId = await redis.get(K.session(token));
  if (!userId || typeof userId !== 'string') return null;
  const raw = await redis.get(K.user(userId));
  if (!raw) return null;
  const user: User = typeof raw === 'string' ? JSON.parse(raw) : (raw as User);
  if (!user.active) return null;
  return user;
}

export async function createSession(userId: string): Promise<string> {
  const token = nanoid();
  await redis.setex(K.session(token), SESSION_TTL, userId);
  return token;
}

export async function destroySession(token: string): Promise<void> {
  await redis.del(K.session(token));
}

export function getSessionCookieName(): string {
  return SESSION_COOKIE;
}
