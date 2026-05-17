import { NextRequest, NextResponse } from 'next/server';
import { redis, K, Domain } from '@/lib/redis';
import { cookies } from 'next/headers';
import { customAlphabet } from 'nanoid';

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 12);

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

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const ids = await redis.zrange(K.allDomains(), 0, -1) as string[];
  if (!ids.length) return NextResponse.json({ domains: [] });

  const raws = await Promise.all(ids.map((id: string) => redis.get(K.domain(id))));
  const domains = raws
    .map((r: any) => { try { return typeof r === 'string' ? JSON.parse(r) : r; } catch (_) { return null; } })
    .filter(Boolean);
  return NextResponse.json({ domains });
}

export async function POST(req: NextRequest) {
  const user = await getUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const body = await req.json();
  const domain = (body.domain || '').toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/$/, '');

  if (!domain) return NextResponse.json({ error: 'Domain is required' }, { status: 400 });
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return NextResponse.json({ error: 'Invalid domain format' }, { status: 400 });

  const id = nanoid();
  const d: Domain = { id, domain, addedAt: Date.now(), addedBy: user.id };
  await redis.set(K.domain(id), JSON.stringify(d));
  await redis.zadd(K.allDomains(), { score: Date.now(), member: id });
  return NextResponse.json({ success: true, domain: d });
}

export async function DELETE(req: NextRequest) {
  const user = await getUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const { id } = await req.json();
  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

  await redis.del(K.domain(id));
  await redis.zrem(K.allDomains(), id);
  return NextResponse.json({ success: true });
}
