import { redirect } from "next/navigation";

import { apiServerOrNull } from "@/lib/api/server";
import type { Profile } from "@/types/api";

import { AdminMobileGate } from "@/features/admin/AdminMobileGate";

/**
 * Admin gate — server-side. Phase 2.C.
 *
 * Two layers:
 *   1. Server: read the viewer's profile. If they aren't admin, redirect to
 *      /app immediately. This is the real gate — backend /admin/* routes
 *      also require admin, but bouncing here skips the dead-end render.
 *   2. Client: on viewports < lg (1024 px), <AdminMobileGate> swaps the
 *      content out for a centered "Cette section est optimisée pour grand
 *      écran." message. Desktop-only by owner decision.
 *
 * The admin column is wider than the 720 px feed column — `max-w-[1100px]`
 * fits the users table comfortably without the sidebar fighting for room.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await apiServerOrNull<Profile>("/profiles/me", {
    cache: "no-store",
  });

  if (!profile) {
    // Shell layout would have redirected to onboarding already; defensive
    // belt-and-braces for direct navigation.
    redirect("/app/onboarding");
  }

  if (!profile.is_admin) {
    redirect("/app");
  }

  return (
    <div className="w-full">
      {/* Mobile gate — owner decision: admin panel is desktop-only.
          AdminMobileGate hides {children} on < lg and shows a friendly
          message instead. */}
      <AdminMobileGate>
        <div className="mx-auto w-full max-w-[1100px]">{children}</div>
      </AdminMobileGate>
    </div>
  );
}
