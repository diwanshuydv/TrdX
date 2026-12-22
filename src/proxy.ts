import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth gate. Pages that need an account redirect to /login when
 * there is no session cookie at all. The API routes still check the session
 * itself, and the pages re-check on the client, so a stale cookie is safe.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has("trdx_session")) return NextResponse.next();
  const url = request.nextUrl.clone();
  const next = request.nextUrl.pathname + request.nextUrl.search;
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/arena/:path*", "/profile", "/settings"],
};
