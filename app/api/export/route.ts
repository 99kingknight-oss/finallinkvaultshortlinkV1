import { NextRequest, NextResponse } from 'next/server';
import { redis, K, LinkData } from '@/lib/redis';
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

export async function GET(_req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const allKeys = await redis.zrange(K.allLinks(), 0, -1, { rev: true }) as string[];
  if (!allKeys.length) {
    return new NextResponse('slug,domain,originalUrl,title,tags,clicks,createdAt,expiresAt,active\n', {
      headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="linkvault-export.csv"' }
    });
  }

  const raws = await Promise.all(allKeys.map((k: string) => redis.get(k)));
  let links: LinkData[] = raws
    .map((r: any) => { try { return typeof r === 'string' ? JSON.parse(r) : r; } catch (_) { return null; } })
    .filter(Boolean) as LinkData[];

  if (user.role !== 'admin') links = links.filter((l: LinkData) => l.createdBy === user.id);

  const escape = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;

  const rows = [
    'slug,domain,short_url,destination_url,title,tags,clicks,created_at,expires_at,active,password_protected',
    ...links.map((l: LinkData) => [
      escape(l.slug),
      escape(l.domain),
      escape(`https://${l.domain}/${l.slug}`),
      escape(l.originalUrl),
      escape(l.title || ''),
      escape((l.tags || []).join(';')),
      l.clicks || 0,
      new Date(l.createdAt).toISOString(),
      l.expiresAt ? new Date(l.expiresAt).toISOString() : '',
      l.active ? 'yes' : 'no',
      l.password ? 'yes' : 'no',
    ].join(','))
  ];

  return new NextResponse(rows.join('\n'), {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="linkvault-export-${new Date().toISOString().split('T')[0]}.csv"`,
      'Cache-Control': 'no-store',
    }
  });
}
