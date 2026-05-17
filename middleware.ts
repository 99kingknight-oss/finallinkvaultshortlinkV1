import { NextRequest, NextResponse } from 'next/server';

export function middleware(req: NextRequest) {
  const host = req.headers.get('host') || '';
  const pathname = req.nextUrl.pathname;

  // Security headers applied to all responses
  const headers = new Headers(req.headers);

  // Only .vercel.app and localhost get dashboard access
  const isAppDomain = host.includes('.vercel.app') || host.includes('localhost');

  if (!isAppDomain) {
    // Shortlink domain — blank page on root, block dashboard
    if (pathname === '/' || pathname === '') {
      return new NextResponse(
        `<!DOCTYPE html><html><head><title>.</title><meta name="robots" content="noindex,nofollow"><style>body{background:#000;margin:0;min-height:100vh}</style></head><body></body></html>`,
        { status: 200, headers: { 'Content-Type': 'text/html', 'X-Robots-Tag': 'noindex, nofollow' } }
      );
    }
    if (pathname.startsWith('/dashboard') || pathname.startsWith('/api/auth')) {
      return new NextResponse(null, { status: 404 });
    }
  }

  // Protect dashboard
  if (isAppDomain && pathname.startsWith('/dashboard')) {
    const token = req.cookies.get('lv_token');
    if (!token?.value) {
      return NextResponse.redirect(new URL('/', req.url));
    }
  }

  const res = NextResponse.next();

  // Security headers on every response
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'no-referrer');
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self';"
  );

  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
