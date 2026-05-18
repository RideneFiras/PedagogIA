"use client";

import { Camera, Loader2 } from "lucide-react";
import { useId, useRef, useState } from "react";

import { FieldError } from "@/components/ui/FieldError";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { avatarGradient, initials } from "@/lib/utils/avatar";

/* ─────────────────────────────────────────────────────────────────────────────
 * <AvatarUpload> — round avatar with a camera overlay that opens a file picker.
 *
 * Phase 1.5.B: direct-to-Supabase Storage upload. No backend endpoint —
 * the bucket policies (see backend/migrations/0003_avatar_storage_policies.sql)
 * gate writes to the caller's own folder, and the public bucket means the
 * resulting URL can be rendered without a signed-URL round trip.
 *
 * Client-side validation (this is UX — server policies are the actual guard):
 *   - Accepted MIME: image/jpeg, image/png, image/webp
 *   - Max raw size: 5 MB before downscale
 *   - Downscale: square-cropped to ≤ 512 × 512 (cover-fit) before upload
 * ────────────────────────────────────────────────────────────────────────── */

const ACCEPTED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_RAW_BYTES = 5 * 1024 * 1024;
const TARGET_SIZE = 512;
const BUCKET = "avatars";

type Props = {
  currentUrl: string | null;
  fullName: string;
  /** User id — used as the storage folder so RLS policies allow the write. */
  userId: string;
  /** Called with the public URL once the upload completes. Parent persists it via PATCH /profiles/me. */
  onUploaded: (url: string) => void;
  /** Outer pixel size of the avatar (square). Defaults to 96 — same as the profile hero. */
  size?: number;
};

export function AvatarUpload({
  currentUrl,
  fullName,
  userId,
  onUploaded,
  size = 96,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Local preview lets the new image show instantly after upload (publicUrl is
  // cached by the browser for the same key — we append a cache-buster).
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const errId = useId();

  const displayedUrl = localUrl ?? currentUrl;

  const pick = () => {
    if (busy) return;
    setError(null);
    inputRef.current?.click();
  };

  const handleFile = async (file: File) => {
    setError(null);

    if (!ACCEPTED_MIME.has(file.type)) {
      setError("Format non supporté. Utilise un fichier JPG, PNG ou WebP.");
      return;
    }
    if (file.size > MAX_RAW_BYTES) {
      setError("Fichier trop volumineux. La taille maximale est de 5 Mo.");
      return;
    }

    setBusy(true);
    try {
      const processed = await downscaleSquare(file, TARGET_SIZE);
      const ext = processed.type === "image/png" ? "png" : "jpg";
      const path = `${userId}/avatar.${ext}`;

      const supabase = supabaseBrowser();
      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(path, processed, {
          upsert: true,
          contentType: processed.type,
          cacheControl: "3600",
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      // Cache-bust so the new image replaces the old one in the browser cache,
      // since the path itself is stable (`{userId}/avatar.{ext}`).
      const publicUrl = `${data.publicUrl}?v=${Date.now()}`;
      setLocalUrl(publicUrl);
      onUploaded(publicUrl);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Échec du téléversement. Réessaie.";
      setError(message);
    } finally {
      setBusy(false);
      // Reset the input so picking the same file twice in a row still fires `change`.
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
  };

  return (
    <div className="inline-flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={pick}
        disabled={busy}
        aria-label="Changer la photo de profil"
        title="Changer la photo"
        aria-describedby={error ? errId : undefined}
        className="group relative inline-flex items-center justify-center rounded-full overflow-hidden ring-4 ring-bg focus:outline-none focus-visible:ring-primary disabled:opacity-80"
        style={{ width: size, height: size }}
      >
        {displayedUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayedUrl}
            alt=""
            width={size}
            height={size}
            className="w-full h-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="avatar w-full h-full"
            style={{
              background: avatarGradient(userId || fullName),
              fontSize: Math.round(size * 0.32),
            }}
          >
            {initials(fullName || "?")}
          </span>
        )}

        {/* Camera overlay — visible on hover/focus, or while busy. */}
        <span
          aria-hidden
          className={`absolute inset-0 flex items-center justify-center bg-black/45 text-white transition-opacity ${
            busy ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
          }`}
        >
          {busy ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Camera className="w-5 h-5" strokeWidth={1.8} />
          )}
        </span>
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={onChange}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      />

      <button
        type="button"
        onClick={pick}
        disabled={busy}
        className="text-caption text-text-muted hover:text-white transition-colors disabled:opacity-60"
      >
        {busy ? "Téléversement…" : "Changer la photo"}
      </button>

      <FieldError id={errId}>{error}</FieldError>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * downscaleSquare — center-crop + resize to a square Blob at most `target` px.
 *
 * Phone cameras dump 4–12 MB JPEGs; uploading them raw is wasteful when we
 * render at 96 px. We cover-crop (keep the center square) and re-encode as
 * JPEG (or PNG when the input was PNG, to preserve any alpha intent).
 * Falls back to the original File if canvas operations fail (very old browsers).
 * ────────────────────────────────────────────────────────────────────────── */
async function downscaleSquare(file: File, target: number): Promise<Blob> {
  if (typeof window === "undefined" || !("createImageBitmap" in window)) {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = Math.floor((bitmap.width - side) / 2);
    const sy = Math.floor((bitmap.height - side) / 2);
    const outSize = Math.min(target, side);

    const canvas = document.createElement("canvas");
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, outSize, outSize);

    const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
    const quality = mime === "image/jpeg" ? 0.88 : undefined;

    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob(resolve, mime, quality),
    );
    return blob ?? file;
  } catch {
    return file;
  }
}
