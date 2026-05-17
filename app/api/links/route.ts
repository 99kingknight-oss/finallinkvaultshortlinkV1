import { NextRequest, NextResponse } from 'next/server';
import { redis, K, LinkData } from '@/lib/redis';
import { cookies } from 'next/headers';
import { customAlphabet } from 'nanoid';
import { sanitizeString, sanitizeUrl, sanitizeTags, sanitizeSlug } from '@/lib/sanitize';

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 6);
const AUTO_DELETE_MS = 15 * 24 * 60 * 60 * 1000;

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
  const search = searchParams.get('q') || '';
  const domainFilter = searchParams.get('domain') || '';

  const allKeys = await redis.zrange(K.allLinks(), 0, -1, { rev: true }) as string[];
  if (!allKeys.length) return NextResponse.json({ links: [], total: 0, totalClicks: 0, activeLinks: 0 });

  const raws = await Promise.all(allKeys.map((k: string) => redis.get(k)));
  let links: LinkData[] = raws
    .map((r: any) => { try { return typeof r === 'string' ? JSON.parse(r) : r; } catch (_) { return null; } })
    .filter(Boolean) as LinkData[];

  const now = Date.now();
  const toDelete = links.filter((l: LinkData) => now - l.createdAt > AUTO_DELETE_MS);
  if (toDelete.length > 0) {
    await Promise.all(toDelete.map(async (l: LinkData) => {
      const key = K.link(l.domain, l.slug);
      await redis.del(key);
      await redis.del(K.clicks(l.domain, l.slug));
      await redis.zrem(K.allLinks(), key);
    }));
    links = links.filter((l: LinkData) => now - l.createdAt <= AUTO_DELETE_MS);
  }

  if (user.role !== 'admin') links = links.filter((l: LinkData) => l.createdBy === user.id);
  if (domainFilter) links = links.filter((l: LinkData) => l.domain === domainFilter);
  if (search) {
    const q = search.toLowerCase();
    links = links.filter((l: LinkData) =>
      l.slug.includes(q) || l.originalUrl.toLowerCase().includes(q) ||
      (l.title || '').toLowerCase().includes(q) ||
      (l.tags || []).some((t: string) => t.toLowerCase().includes(q))
    );
  }

  const totalClicks = links.reduce((s: number, l: LinkData) => s + (l.clicks || 0), 0);
  const activeLinks = links.filter((l: LinkData) => {
    if (!l.active) return false;
    if (l.expiresAt && l.expiresAt < now) return false;
    if (l.maxClicks !== null && l.maxClicks !== undefined && l.clicks >= l.maxClicks) return false;
    return true;
  }).length;

  return NextResponse.json({ links, total: links.length, totalClicks, activeLinks });
}

export async function POST(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();

  const originalUrl = sanitizeUrl(body.originalUrl || '');
  const customSlug = sanitizeSlug(body.customSlug || '');
  const domain = sanitizeString(body.domain || '', 100);
  const title = sanitizeString(body.title || '', 200);
  const notes = sanitizeString(body.notes || '', 500);
  const tags = sanitizeTags(body.tags || []);
  const password = sanitizeString(body.password || '', 100);
  const utmSource = sanitizeString(body.utmSource || '', 100);
  const utmMedium = sanitizeString(body.utmMedium || '', 100);
  const utmCampaign = sanitizeString(body.utmCampaign || '', 100);

  if (!originalUrl) return NextResponse.json({ error: 'Valid URL is required' }, { status: 400 });
  if (!domain) return NextResponse.json({ error: 'Domain is required' }, { status: 400 });

  try { new URL(originalUrl); } catch (_) { return NextResponse.json({ error: 'Invalid URL format' }, { status: 400 }); }

  const slug = customSlug || nanoid();
  const linkKey = K.link(domain, slug);
  const exists = await redis.get(linkKey);
  if (exists) return NextResponse.json({ error: 'This slug is already taken on this domain' }, { status: 409 });

  let finalUrl = originalUrl;
  if (utmSource || utmMedium || utmCampaign) {
    try {
      const u = new URL(originalUrl);
      if (utmSource) u.searchParams.set('utm_source', utmSource);
      if (utmMedium) u.searchParams.set('utm_medium', utmMedium);
      if (utmCampaign) u.searchParams.set('utm_campaign', utmCampaign);
      finalUrl = u.toString();
    } catch (_) {}
  }

  const now = Date.now();
  const autoDeleteAt = now + AUTO_DELETE_MS;
  const userExpiresAt = body.expiresAt ? new Date(body.expiresAt).getTime() : null;
  const finalExpiresAt = userExpiresAt ? Math.min(userExpiresAt, autoDeleteAt) : autoDeleteAt;

  const link: LinkData = {
    id: nanoid(), slug, domain, originalUrl: finalUrl,
    title, tags, createdAt: now, createdBy: user.id,
    expiresAt: finalExpiresAt,
    maxClicks: body.maxClicks ? parseInt(String(body.maxClicks), 10) : null,
    clicks: 0, active: true, password,
    utmSource, utmMedium, utmCampaign, notes,
  };

  const ttlSeconds = Math.ceil(AUTO_DELETE_MS / 1000);
  await redis.setex(linkKey, ttlSeconds, JSON.stringify(link));
  await redis.zadd(K.allLinks(), { score: now, member: linkKey });

  return NextResponse.json({ success: true, link, shortUrl: `https://${domain}/${slug}` });
}

export async function PUT(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const domain = sanitizeString(body.domain || '', 100);
  const slug = sanitizeSlug(body.slug || '');
  const originalUrl = body.originalUrl ? sanitizeUrl(body.originalUrl) : undefined;
  const title = body.title !== undefined ? sanitizeString(body.title, 200) : undefined;

  if (!domain || !slug) return NextResponse.json({ error: 'domain and slug required' }, { status: 400 });

  const key = K.link(domain, slug);
  const raw = await redis.get(key);
  if (!raw) return NextResponse.json({ error: 'Link not found' }, { status: 404 });

  const link: LinkData = typeof raw === 'string' ? JSON.parse(raw) : (raw as LinkData);
  if (user.role !== 'admin' && link.createdBy !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  if (originalUrl) {
    try { new URL(originalUrl); } catch (_) { return NextResponse.json({ error: 'Invalid URL' }, { status: 400 }); }
  }

  const updated: LinkData = {
    ...link,
    originalUrl: originalUrl || link.originalUrl,
    title: title !== undefined ? title : link.title,
  };

  const remainingTtl = await redis.ttl(key);
  if (remainingTtl > 0) {
    await redis.setex(key, remainingTtl, JSON.stringify(updated));
  } else {
    await redis.set(key, JSON.stringify(updated));
  }

  return NextResponse.json({ success: true, link: updated });
}

export async function PATCH(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { domain, slug, updates } = await req.json();
  if (!domain || !slug) return NextResponse.json({ error: 'domain and slug required' }, { status: 400 });

  const key = K.link(domain, slug);
  const raw = await redis.get(key);
  if (!raw) return NextResponse.json({ error: 'Link not found' }, { status: 404 });

  const link: LinkData = typeof raw === 'string' ? JSON.parse(raw) : (raw as LinkData);
  if (user.role !== 'admin' && link.createdBy !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const updated = { ...link, ...updates };
  const remainingTtl = await redis.ttl(key);
  if (remainingTtl > 0) {
    await redis.setex(key, remainingTtl, JSON.stringify(updated));
  } else {
    await redis.set(key, JSON.stringify(updated));
  }

  return NextResponse.json({ success: true, link: updated });
}

export async function DELETE(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();

  if (Array.isArray(body.links)) {
    const results = await Promise.all(body.links.map(async ({ domain, slug }: { domain: string; slug: string }) => {
      const key = K.link(domain, slug);
      const raw = await redis.get(key);
      if (!raw) return false;
      const link: LinkData = typeof raw === 'string' ? JSON.parse(raw) : (raw as LinkData);
      if (user.role !== 'admin' && link.createdBy !== user.id) return false;
      await redis.del(key);
      await redis.del(K.clicks(domain, slug));
      await redis.zrem(K.allLinks(), key);
      return true;
    }));
    return NextResponse.json({ success: true, deleted: results.filter(Boolean).length });
  }

  const { domain, slug } = body;
  if (!domain || !slug) return NextResponse.json({ error: 'domain and slug required' }, { status: 400 });

  const key = K.link(domain, slug);
  const raw = await redis.get(key);
  if (!raw) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const link: LinkData = typeof raw === 'string' ? JSON.parse(raw) : (raw as LinkData);
  if (user.role !== 'admin' && link.createdBy !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  await redis.del(key);
  await redis.del(K.clicks(domain, slug));
  await redis.zrem(K.allLinks(), key);
  return NextResponse.json({ success: true });
}
