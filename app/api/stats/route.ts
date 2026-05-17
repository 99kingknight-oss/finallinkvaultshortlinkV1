import { NextRequest, NextResponse } from 'next/server';
import { redis, K, ClickEvent } from '@/lib/redis';
import { cookies } from 'next/headers';

async function getUser() {
  const cookieStore = cookies();
  const token = cookieStore.get('lv_token')?.value;
  if (!token) return null;
  const userId = await redis.get(K.session(token));
  if (!userId || typeof userId !== 'string') return null;
  const raw = await redis.get(K.user(userId));
  if (!raw) return null;
  const user = typeof raw === 'string' ? JSON.parse(raw) : raw;
  return user.active ? user : null;
}

export async function GET(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const domain = searchParams.get('domain');
  const slug = searchParams.get('slug');
  if (!domain || !slug) return NextResponse.json({ error: 'domain and slug required' }, { status: 400 });

  const rawEvents = await redis.lrange(K.clicks(domain, slug), 0, 499) as string[];
  const events: ClickEvent[] = rawEvents
    .map((e: string) => { try { return typeof e === 'string' ? JSON.parse(e) : e; } catch (_) { return null; } })
    .filter(Boolean) as ClickEvent[];

  const byDay: Record<string, number> = {};
  events.forEach((ev: ClickEvent) => {
    const d = new Date(ev.timestamp).toISOString().split('T')[0];
    byDay[d] = (byDay[d] || 0) + 1;
  });

  const today = new Date();
  const chartData = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (29 - i));
    const key = d.toISOString().split('T')[0];
    return { date: key, clicks: byDay[key] || 0 };
  });

  const refs: Record<string, number> = {};
  events.forEach((e: ClickEvent) => {
    const r = e.referer || 'Direct';
    refs[r] = (refs[r] || 0) + 1;
  });
  const topRefs = Object.entries(refs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name, count }));

  return NextResponse.json({ totalClicks: events.length, chartData, topRefs, recent: events.slice(0, 20) });
}
