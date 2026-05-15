import { NextRequest, NextResponse } from "next/server";

/**
 * Inject the request pathname into a header so RSC layouts can read it via
 * `headers().get('x-pathname')`. Used by `app/app/layout.tsx` to let the
 * public post-detail route (`/app/posts/[id]`) skip the auth redirect.
 *
 * No matcher narrowing here — overhead is negligible (one header set) and
 * every page benefits from path-awareness.
 */
export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // Skip _next, static, and api so we don't add header overhead to those.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
