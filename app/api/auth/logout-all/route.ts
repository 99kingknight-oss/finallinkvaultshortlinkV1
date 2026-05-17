import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { redis, K } from '@/lib/redis';

export async function POST(_req: NextRequest) {
  const cookieStore = cookies();
  const token = cookieStore.get('lv_token')?.value;
  if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const userId = await redis.get(K.session(token));
  if (!userId || typeof userId !== 'string') {
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
  }

  const sessions = await redis.smembers(`sessions:${userId}`) as string[];
  if (sessions.length > 0) {
    await Promise.all(sessions.map((s: string) => redis.del(K.session(s))));
  }
  await redis.del(`sessions:${userId}`);

  const res = NextResponse.json({ success: true });
  res.cookies.set('lv_token', '', { maxAge: 0, path: '/' });
  return res;
}
