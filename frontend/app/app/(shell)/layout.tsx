import { redirect } from "next/navigation";

import { apiServerOrNull } from "@/lib/api/server";
import type { Profile } from "@/types/api";

import { AppShell } from "@/features/app/shell";

/**
 * Profile-required area. If the user has no profile yet, send them to
 * onboarding (which lives outside this route group).
 */
export default async function ShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await apiServerOrNull<Profile>("/profiles/me", { cache: "no-store" });

  if (!profile) {
    redirect("/app/onboarding");
  }

  return <AppShell profile={profile}>{children}</AppShell>;
}
