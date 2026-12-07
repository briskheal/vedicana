import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);

  const isAdminRoute = pathname.startsWith('/admin');
  const isAdminApiRoute = pathname.startsWith('/api/admin');

  const isWorkspaceAuthPage =
    pathname === '/workspace/login' || pathname === '/workspace/register';
  const isWorkspaceAuthApi = pathname.startsWith('/api/workspace/auth');
  const isWorkspaceRoute = pathname.startsWith('/workspace') && !isWorkspaceAuthPage;
  const isWorkspaceApiRoute = pathname.startsWith('/api/workspace') && !isWorkspaceAuthApi;

  // 1. Protect Admin Pages & Admin APIs (strictly role === 'admin')
  if (isAdminRoute || isAdminApiRoute) {
    const token = request.cookies.get('vedicana_session')?.value;

    if (!token) {
      if (isAdminApiRoute) {
        return NextResponse.json({ error: 'Unauthorized: Missing session token' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/login', request.url));
    }

    try {
      const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fallback_secret_key_vedicana_auth_xyz123');
      const { payload } = await jwtVerify(token, secret);

      if (payload.role !== 'admin') {
        if (isAdminApiRoute) {
          return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
        }
        return NextResponse.redirect(new URL('/', request.url));
      }
    } catch (error) {
      console.error('Middleware JWT Verification Failed:', error.message);
      if (isAdminApiRoute) {
        return NextResponse.json({ error: 'Unauthorized: Invalid or expired session' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  // 2. Protect Standalone Workspace Pages & APIs (role === 'admin' OR 'team_member')
  if (isWorkspaceRoute || isWorkspaceApiRoute) {
    const token = request.cookies.get('vedicana_session')?.value;

    if (!token) {
      if (isWorkspaceApiRoute) {
        return NextResponse.json({ error: 'Unauthorized: Missing session token' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/workspace/login', request.url));
    }

    try {
      const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fallback_secret_key_vedicana_auth_xyz123');
      const { payload } = await jwtVerify(token, secret);

      if (payload.role !== 'admin' && payload.role !== 'team_member') {
        if (isWorkspaceApiRoute) {
          return NextResponse.json({ error: 'Forbidden: Workspace access requires team approval.' }, { status: 403 });
        }
        return NextResponse.redirect(new URL('/workspace/login?error=unauthorized', request.url));
      }
    } catch (error) {
      if (isWorkspaceApiRoute) {
        return NextResponse.json({ error: 'Unauthorized: Invalid or expired session' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/workspace/login', request.url));
    }
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
