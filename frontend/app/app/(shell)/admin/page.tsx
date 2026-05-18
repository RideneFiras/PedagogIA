import { AdminUsersTable } from "@/features/admin/AdminUsersTable";

/**
 * Admin home — Phase 2.C.
 *
 * Renders the users table. The actual data fetching, debounced search,
 * pagination, and skeleton/empty states all live in the client component
 * so this page stays a thin shell that picks up the initial ?q= from
 * the URL.
 */
export default function AdminPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const initialQuery =
    typeof searchParams.q === "string" ? searchParams.q : "";

  return (
    <div className="py-10 space-y-8">
      <header className="space-y-2">
        <h1 className="text-h1">Administration</h1>
        <p className="text-body text-text-muted">
          Vue d&apos;ensemble des enseignants inscrits.
        </p>
      </header>

      <AdminUsersTable initialQuery={initialQuery} />
    </div>
  );
}
