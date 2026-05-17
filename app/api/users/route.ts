import { NextRequest, NextResponse } from 'next/server';
import { redis, K, User } from '@/lib/redis';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { customAlphabet } from 'nanoid';

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 16);

async function getAdmin() {
  const cookieStore = cookies();
  const token = cookieStore.get('lv_token')?.value;
  if (!token) return null;
  const userId = await redis.get(K.session(token));
  if (!userId || typeof userId !== 'string') return null;
  const raw = await redis.get(K.user(userId));
  if (!raw) return null;
  const user = typeof raw === 'string' ? JSON.parse(raw) : raw;
  return user.active && user.role === 'admin' ? user : null;
}

export async function GET() {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const ids = await redis.zrange(K.allUsers(), 0, -1) as string[];
  if (!ids.length) return NextResponse.json({ users: [] });

  const raws = await Promise.all(ids.map((id: string) => redis.get(K.user(id))));
  const users = raws
    .map((r: any) => {
      try {
        const u = typeof r === 'string' ? JSON.parse(r) : r;
        if (!u) return null;
        const { passwordHash, ...safe } = u;
        return safe;
      } catch (_) { return null; }
    })
    .filter(Boolean);

  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const { email, password, name, role } = await req.json();
  if (!email || !password || !name) return NextResponse.json({ error: 'email, password, name required' }, { status: 400 });

  const emailLower = email.toLowerCase().trim();
  const existing = await redis.get(K.userByEmail(emailLower));
  if (existing) return NextResponse.json({ error: 'Email already in use' }, { status: 409 });

  const id = nanoid();
  const passwordHash = await bcrypt.hash(password, 10);
  const user: User = { id, email: emailLower, passwordHash, name, role: role === 'admin' ? 'admin' : 'member', createdAt: Date.now(), active: true };

  await redis.set(K.user(id), JSON.stringify(user));
  await redis.set(K.userByEmail(emailLower), id);
  await redis.zadd(K.allUsers(), { score: Date.now(), member: id });

  const { passwordHash: _, ...safe } = user;
  return NextResponse.json({ success: true, user: safe });
}

export async function PATCH(req: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const { id, updates } = await req.json();
  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

  const raw = await redis.get(K.user(id));
  if (!raw) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const user: User = typeof raw === 'string' ? JSON.parse(raw) : (raw as User);
  let updated = { ...user, ...updates };

  if (updates.password) {
    updated.passwordHash = await bcrypt.hash(updates.password, 10);
    delete updated.password;
  }

  await redis.set(K.user(id), JSON.stringify(updated));
  const { passwordHash: _, ...safe } = updated;
  return NextResponse.json({ success: true, user: safe });
}

export async function DELETE(req: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const { id } = await req.json();
  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });
  if (id === admin.id) return NextResponse.json({ error: 'Cannot delete yourself' }, { status: 400 });

  const raw = await redis.get(K.user(id));
  if (!raw) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const u: User = typeof raw === 'string' ? JSON.parse(raw) : (raw as User);
  await redis.del(K.user(id));
  await redis.del(K.userByEmail(u.email));
  await redis.zrem(K.allUsers(), id);
  return NextResponse.json({ success: true });
}
