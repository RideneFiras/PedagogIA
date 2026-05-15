import { apiServer } from "@/lib/api/server";
import type { Profile, ReferenceData } from "@/types/api";

import { ProfileEditForm } from "@/features/profile/profile-edit-form";

export default async function EditProfilePage() {
  const [me, reference] = await Promise.all([
    apiServer<Profile>("/profiles/me", { cache: "no-store" }),
    apiServer<ReferenceData>("/reference", { next: { revalidate: 3600 } }),
  ]);

  return <ProfileEditForm profile={me} reference={reference} />;
}
