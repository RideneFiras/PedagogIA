import { apiServer } from "@/lib/api/server";
import type { Conversation, Page } from "@/types/api";

import { ConversationsList } from "@/features/messages/conversations-list";

/**
 * Messagerie — Phase 1.5.I.
 *
 * Server-fetches the first 20 conversations and renders the list. The
 * thread view lives at `/app/messages/[id]`.
 *
 * `force-dynamic` because conversations sort by `last_message_at` and the
 * bell-poll-driven view must always reflect the latest state (no stale cache).
 */
export const dynamic = "force-dynamic";

export default async function MessagesRoute() {
  const initial = await apiServer<Page<Conversation>>(
    "/me/conversations?limit=20&offset=0",
    { cache: "no-store" },
  );

  return (
    <div className="max-w-2xl mx-auto py-6 md:py-8 px-4 md:px-0">
      <h1 className="text-h1 font-display font-bold text-white mb-6">
        Messagerie
      </h1>
      <ConversationsList initial={initial} />
    </div>
  );
}
