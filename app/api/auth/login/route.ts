import { NextRequest, NextResponse } from 'next/server';
import { redis, K, User } from '@/lib/redis';
import bcrypt from 'bcryptjs';
import { customAlphabet } from 'nanoid';

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 32);
const SESSION_TTL = 60 * 60 * 24 * 7;

// Rate limiting: max 5 attempts per IP per 15 minutes
const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 60 * 15;

async function checkRateLimit(ip: string): Promise<{ blocked: boolean; remaining: number }> {
  const key = `ratelimit:login:${ip}`;
  const attempts = await redis.incr(key);
  if (attempts === 1) {
    await redis.expire(key, WINDOW_SECONDS);
  }
  if (attempts > MAX_ATTEMPTS) {
    return { blocked: true, remaining: 0 };
  }
  return { blocked: false, remaining: MAX_ATTEMPTS - attempts };
}

async function ensureSuperAdmin() {
  const email = process.env.SUPER_ADMIN_EMAIL;
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!email || !password) return;
  const existing = await redis.get(K.userByEmail(email.toLowerCase()));
  if (existing) return;
  const id = nanoid();
  const passwordHash = await bcrypt.hash(password, 12);
  const user: User = { id, email: email.toLowerCase(), passwordHash, name: 'Admin', role: 'admin', createdAt: Date.now(), active: true };
  await redis.set(K.user(id), JSON.stringify(user));
  await redis.set(K.userByEmail(email.toLowerCase()), id);
  await redis.zadd(K.allUsers(), { score: Date.now(), member: id });
}

export async function POST(req: NextRequest) {
  try {
    // Rate limiting
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
    const { blocked } = await checkRateLimit(ip);
    if (blocked) {
      return NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 });
    }

    await ensureSuperAdmin();

    const body = await req.json();
    const email = (body.email || '').toLowerCase().trim();
    const password = body.password || '';

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    // Artificial delay to slow down brute force (even if cached)
    await new Promise(r => setTimeout(r, 500));

    const userId = await redis.get(K.userByEmail(email));
    if (!userId || typeof userId !== 'string') {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const raw = await redis.get(K.user(userId));
    if (!raw) return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });

    const user: User = typeof raw === 'string' ? JSON.parse(raw) : (raw as User);
    if (!user.active) return NextResponse.json({ error: 'Account is disabled' }, { status: 403 });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });

    // Clear rate limit on successful login
    await redis.del(`ratelimit:login:${ip}`);

    const token = nanoid();
    await redis.setex(K.session(token), SESSION_TTL, user.id);

    // Track active sessions for this user
    await redis.sadd(`sessions:${user.id}`, token);
    await redis.expire(`sessions:${user.id}`, SESSION_TTL);

    const res = NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });

    res.cookies.set('lv_token', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: SESSION_TTL,
      path: '/',
    });

    return res;
  } catch (_) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
