import { notFound } from "next/navigation";

import { apiServer, apiServerOrNull } from "@/lib/api/server";
import type {
  Conversation,
  Message,
  Page as ApiPage,
  Profile,
} from "@/types/api";

import { MessageThread } from "@/features/messages/message-thread";

/**
 * Thread view — Phase 1.5.I.
 *
 * Server-fetches the conversation (looked up from the caller's conversations
 * list) and the first 50 messages. The thread is rendered by the client
 * `<MessageThread>` which handles polling, optimistic-send, and mark-on-read
 * (the latter is also enforced server-side as a side effect of the messages
 * GET — see backend service).
 *
 * 404 if the caller isn't a participant — `apiServerOrNull` swallows the
 * backend's 404 and we re-route via `notFound()`.
 */
export const dynamic = "force-dynamic";

type Props = {
  params: { id: string };
};

export default async function ThreadRoute({ params }: Props) {
  const [me, messages, allConversations] = await Promise.all([
    apiServer<Profile>("/profiles/me", { cache: "no-store" }),
    apiServerOrNull<ApiPage<Message>>(
      `/conversations/${params.id}/messages?limit=50&offset=0`,
      { cache: "no-store" },
    ),
    apiServer<ApiPage<Conversation>>(
      "/me/conversations?limit=50&offset=0",
      { cache: "no-store" },
    ),
  ]);

  if (messages === null) {
    notFound();
  }

  const conversation = allConversations.items.find((c) => c.id === params.id);
  if (!conversation) {
    notFound();
  }

  return (
    <div className="max-w-2xl mx-auto h-full">
      <MessageThread
        conversation={conversation}
        viewerId={me.id}
        initial={messages}
      />
    </div>
  );
}
