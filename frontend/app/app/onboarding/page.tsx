import { redirect } from "next/navigation";

import { apiServer, apiServerOrNull } from "@/lib/api/server";
import type { Profile, ReferenceData } from "@/types/api";

import { OnboardingForm } from "@/features/profile/onboarding-form";

export default async function OnboardingPage() {
  // If a profile already exists, bounce to the feed. Onboarding is one-shot.
  const existing = await apiServerOrNull<Profile>("/profiles/me", { cache: "no-store" });
  if (existing) redirect("/app");

  const reference = await apiServer<ReferenceData>("/reference", {
    next: { revalidate: 3600 },
  });

  return <OnboardingForm reference={reference} />;
}
