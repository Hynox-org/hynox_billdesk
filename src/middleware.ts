import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const COOKIE_NAME = 'wa_saas_token';

function decodeBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function decodeVerifiedSession(token: string): Promise<{ role?: string; exp?: number } | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const secret = process.env.JWT_SECRET?.trim();
  if (secret) {
    try {
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify']
      );
      const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
      const sigBytes = decodeBase64Url(parts[2]);
      const sigBuffer = sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength) as ArrayBuffer;
      const valid = await crypto.subtle.verify('HMAC', key, sigBuffer, data);
      if (!valid) return null;
    } catch {
      return null;
    }
  }

  try {
    const payloadBytes = decodeBase64Url(parts[1]);
    const payloadJson = new TextDecoder().decode(payloadBytes);
    const payload = JSON.parse(payloadJson) as { role?: string; exp?: number };
    if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Allow public routes, static assets, and auth endpoints
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/api/auth/') ||
    (pathname.startsWith('/api/receipts/') && pathname.endsWith('/pdf')) ||
    pathname === '/receipt' ||
    pathname.startsWith('/receipt/') ||
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/register'
  ) {
    return NextResponse.next();
  }

  // 2. Read Session Cookies (wa_saas_token or Supabase access token)
  const token = request.cookies.get(COOKIE_NAME)?.value;
  const hasSupabaseToken = Boolean(request.cookies.get('hynox_access_token')?.value);

  const isDashboardRoute = pathname.startsWith('/dashboard');
  const isAdminApiRoute = pathname.startsWith('/api/admin');
  const isAdminRoute = pathname.startsWith('/admin') || isAdminApiRoute;

  if (!token && !hasSupabaseToken) {
    if (pathname.startsWith('/api/receipts/') && !pathname.endsWith('/pdf')) {
      const orderNum = pathname.replace('/api/receipts/', '').split('/')[0];
      const acceptsHtml = request.headers.get('accept')?.includes('text/html');
      if (acceptsHtml) {
        return NextResponse.redirect(new URL(`/receipt/${orderNum}`, request.url));
      }
      return NextResponse.json({ error: 'Unauthorized: Store authentication required' }, { status: 401 });
    }

    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // 3. Verify JWT signature (when JWT_SECRET is set) and enforce role-based route guard
  if (token) {
    const session = await decodeVerifiedSession(token);
    if (!session) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: 'Unauthorized: Invalid or expired session' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/login', request.url));
    }

    if (isAdminRoute && session.role !== 'SUPER_ADMIN') {
      if (isAdminApiRoute) {
        return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
      }
      return NextResponse.redirect(new URL('/dashboard/pos', request.url));
    }

    if (isDashboardRoute && session.role === 'SUPER_ADMIN') {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
