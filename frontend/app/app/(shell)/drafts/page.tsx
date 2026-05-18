import { apiServer } from "@/lib/api/server";
import type { Page, Post, ReferenceData } from "@/types/api";

import { DraftsPage } from "@/features/drafts/drafts-page";

/**
 * Mes brouillons — caller-only listing of private drafts.
 *
 * Drafts never appear in the public feed (RLS + explicit filter in the
 * backend repository). This page is the single entry point for the author to
 * see, edit, publish, or delete them.
 */
export default async function Drafts() {
  const [drafts, reference] = await Promise.all([
    apiServer<Page<Post>>("/me/drafts?limit=20&offset=0", { cache: "no-store" }),
    apiServer<ReferenceData>("/reference", { next: { revalidate: 3600 } }),
  ]);

  return <DraftsPage initialDrafts={drafts} reference={reference} />;
}
