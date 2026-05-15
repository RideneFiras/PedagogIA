import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { supabaseServer } from "@/lib/supabase/server";

/**
 * Auth gate for the /app area.
 *
 * Most /app routes are signed-in only. The post-detail route
 * (`/app/posts/[id]`) is intentionally public per CLAUDE.md §6 (the API
 * accepts optional auth on `GET /posts/{id}`) so anyone with a link can read
 * the post; the detail page itself renders a sign-up overlay over the
 * actions for anonymous viewers.
 *
 * The pathname is read from the `x-pathname` header set by `middleware.ts`.
 */
const PUBLIC_PATH_PREFIXES = ["/app/posts/"];

export default async function AppRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = headers().get("x-pathname") ?? "";
  const isPublicPath = PUBLIC_PATH_PREFIXES.some((p) => pathname.startsWith(p));

  if (isPublicPath) {
    return <>{children}</>;
  }

  const supabase = supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/?auth_error=not_signed_in");
  }

  return <>{children}</>;
}
