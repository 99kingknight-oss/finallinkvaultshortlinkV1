import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { redis, K } from '@/lib/redis';

export async function POST(_req: NextRequest) {
  const cookieStore = cookies();
  const token = cookieStore.get('lv_token')?.value;

  if (token) {
    // Get user id from session before deleting
    const userId = await redis.get(K.session(token));
    // Delete this specific session
    await redis.del(K.session(token));
    // Remove from user's session set
    if (userId && typeof userId === 'string') {
      await redis.srem(`sessions:${userId}`, token);
    }
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set('lv_token', '', { maxAge: 0, path: '/' });
  return res;
}
