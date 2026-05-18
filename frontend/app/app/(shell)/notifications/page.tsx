import { apiServer } from "@/lib/api/server";
import type { Notification, Page, Profile } from "@/types/api";

import { NotificationsList } from "@/features/notifications/notifications-list";

/**
 * Notifications — Phase 1.5.F.
 *
 * Server-fetches the first 30 notifications + the viewer profile. The
 * <NotificationsList> client component handles auto-mark-as-read (2s timer),
 * single-item mark-on-click, and the "Tout marquer comme lu" bulk action.
 *
 * `force-dynamic` because the bell-poll-driven view must always reflect the
 * latest state (no stale cache).
 */
export const dynamic = "force-dynamic";

export default async function NotificationsRoute() {
  const [initial, me] = await Promise.all([
    apiServer<Page<Notification>>("/me/notifications?limit=30&offset=0", {
      cache: "no-store",
    }),
    apiServer<Profile>("/profiles/me", { cache: "no-store" }),
  ]);

  return (
    <div className="max-w-2xl mx-auto py-6 md:py-8 px-4 md:px-0">
      <h1 className="text-h1 font-display font-bold text-white mb-6">
        Notifications
      </h1>
      <NotificationsList initial={initial} viewerId={me.id} />
    </div>
  );
}
