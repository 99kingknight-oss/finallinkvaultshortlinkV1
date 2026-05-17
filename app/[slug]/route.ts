import { NextRequest, NextResponse } from 'next/server';
import { redis, K, LinkData, ClickEvent } from '@/lib/redis';

function page(title: string, emoji: string, heading: string, body: string, color: string) {
  return new NextResponse(
    `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:system-ui,sans-serif;background:#0a0a0f;color:#f0f0f8;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}.c{background:#111118;border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:48px 40px;text-align:center;max-width:400px;width:100%}.e{font-size:56px;margin-bottom:20px}h1{font-size:20px;font-weight:700;color:${color};margin-bottom:10px}p{font-size:14px;color:rgba(240,240,248,0.5);line-height:1.6}</style></head><body><div class="c"><div class="e">${emoji}</div><h1>${heading}</h1><p>${body}</p></div></body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html' } }
  );
}

function passwordPage(hasError: boolean) {
  return new NextResponse(
    `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Protected Link</title><style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:system-ui,sans-serif;background:#0a0a0f;color:#f0f0f8;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}.c{background:#111118;border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:40px;max-width:380px;width:100%}h2{font-size:18px;font-weight:600;margin-bottom:8px}.e{font-size:48px;margin-bottom:16px}p{font-size:13px;color:rgba(240,240,248,0.5);margin-bottom:24px}input{width:100%;background:#1a1a24;border:1px solid rgba(255,255,255,0.12);border-radius:8px;padding:10px 14px;color:#f0f0f8;font-size:14px;outline:none;margin-bottom:12px;box-sizing:border-box}input:focus{border-color:#6c63ff}button{width:100%;padding:11px;background:#6c63ff;color:white;border:none;border-radius:8px;font-size:14px;font-weight:500;cursor:pointer}.err{color:#ef4444;font-size:12px;margin-bottom:12px;padding:8px;background:rgba(239,68,68,0.1);border-radius:6px}</style></head><body><div class="c"><div class="e">🔒</div><h2>Password Required</h2><p>This link is password protected.</p>${hasError ? '<div class="err">❌ Wrong password, try again.</div>' : ''}<form method="GET"><input type="password" name="p" placeholder="Enter password" autofocus required /><button type="submit">Unlock →</button></form></div></body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html' } }
  );
}

export async function GET(req: NextRequest) {
  // Extract slug from pathname — works in all Next.js 14 versions
  const slug = req.nextUrl.pathname.replace(/^\//, '');

  if (!slug || slug === 'favicon.ico') {
    return NextResponse.redirect(new URL('/', req.url));
  }

  const host = (req.headers.get('host') || '').split(':')[0];

  // Try exact domain match first
  let linkKey = K.link(host, slug);
  let raw: string | null = null;

  const directRaw = await redis.get(linkKey);
  if (directRaw) {
    raw = typeof directRaw === 'string' ? directRaw : JSON.stringify(directRaw);
  } else {
    // Fallback: find any link with this slug (handles Vercel preview URLs)
    const allKeys = await redis.zrange(K.allLinks(), 0, -1) as string[];
    const match = allKeys.find((k: string) => k.endsWith(`:${slug}`));
    if (match) {
      const matchRaw = await redis.get(match);
      if (matchRaw) {
        raw = typeof matchRaw === 'string' ? matchRaw : JSON.stringify(matchRaw);
        linkKey = match;
      }
    }
  }

  if (!raw) {
    return page('Not Found', '🔍', 'Link Not Found', 'This short link does not exist or has been removed.', '#ef4444');
  }

  let link: LinkData;
  try {
    link = JSON.parse(raw);
  } catch (_) {
    return page('Error', '⚠️', 'Something went wrong', 'Could not load this link.', '#f97316');
  }

  if (!link.active) {
    return page('Disabled', '⛔', 'Link Disabled', 'This link has been disabled by its owner.', '#f97316');
  }

  if (link.expiresAt && link.expiresAt < Date.now()) {
    return page('Expired', '⏰', 'Link Expired', 'This link has expired and is no longer active.', '#eab308');
  }

  if (link.maxClicks !== null && link.maxClicks !== undefined && link.clicks >= link.maxClicks) {
    return page('Limit Reached', '🚫', 'Click Limit Reached', `This link was limited to ${link.maxClicks} clicks.`, '#f97316');
  }

  if (link.password) {
    const provided = req.nextUrl.searchParams.get('p');
    if (!provided) return passwordPage(false);
    if (provided !== link.password) return passwordPage(true);
  }

  // Track click async
  const event: ClickEvent = {
    timestamp: Date.now(),
    referer: req.headers.get('referer') || '',
    userAgent: req.headers.get('user-agent') || '',
    ip: req.headers.get('x-forwarded-for') || '',
  };

  Promise.all([
    redis.lpush(K.clicks(link.domain, slug), JSON.stringify(event)),
    redis.ltrim(K.clicks(link.domain, slug), 0, 999),
    (async () => {
      const fresh = await redis.get(linkKey);
      if (fresh) {
        const l: LinkData = typeof fresh === 'string' ? JSON.parse(fresh) : (fresh as LinkData);
        l.clicks = (l.clicks || 0) + 1;
        await redis.set(linkKey, JSON.stringify(l));
      }
    })(),
  ]).catch(() => {});

  return NextResponse.redirect(link.originalUrl, { status: 302 });
}
