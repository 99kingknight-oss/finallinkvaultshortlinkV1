import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { cookies } from 'next/headers';
import { redis, K } from '@/lib/redis';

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

  const url = new URL(req.url).searchParams.get('url');
  if (!url) return NextResponse.json({ error: 'url required' }, { status: 400 });

  const qr = await QRCode.toDataURL(url, {
    width: 300,
    margin: 2,
    color: { dark: '#f0f0f8', light: '#111118' },
  });
  return NextResponse.json({ qr });
}
