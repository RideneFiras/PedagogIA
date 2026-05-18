"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { FieldError } from "@/components/ui/FieldError";
import { supabaseBrowser } from "@/lib/supabase/browser";

/* ─────────────────────────────────────────────────────────────────────────────
 * <ImageUpload> — composer image picker for Phase 1.5.G post attachments.
 *
 * Direct-to-Supabase upload — no backend endpoint. Each tile uploads to the
 * `post-attachments` bucket at `{userId}/{postDraftId}/{position}.{ext}` so
 * each post draft owns its own folder. The bucket is public, so the resulting
 * public URL renders via <Image> without a signed-URL round trip (host is
 * whitelisted in next.config.js).
 *
 * Client-side validation (UX — bucket RLS is the actual guard):
 *   - Accepted MIME: image/jpeg, image/png, image/webp
 *   - Max raw size: 5 MB before downscale
 *   - Downscale: max 2000 px on the longest edge, re-encoded as JPEG 0.85
 *     (PNG kept as PNG to preserve alpha intent)
 *
 * The component is controlled — the parent owns the `images` array and we
 * surface changes via `onChange`. Local object-URL previews are used while a
 * file uploads, then swapped to the public URL on success.
 * ────────────────────────────────────────────────────────────────────────── */

const ACCEPTED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_RAW_BYTES = 5 * 1024 * 1024;
const MAX_LONGEST_EDGE = 2000;
const BUCKET = "post-attachments";
const DEFAULT_MAX_IMAGES = 4;

export type UploadedImage = {
  /** Public URL once upload completes. Empty string while still uploading. */
  url: string;
  /** Object URL used for instant preview before upload completes. */
  localPreview?: string;
};

type Props = {
  /** Caller's user id — used as the first folder segment so RLS allows the write. */
  userId: string;
  /** Stable id for this composer session so retries hit the same folder. Auto-generated when omitted. */
  postDraftId?: string;
  /** Max images allowed in this composer. Default 4 — Facebook composer cap. */
  maxImages?: number;
  /** Controlled image list. */
  images: UploadedImage[];
  /** Called whenever the image list changes (add / remove / upload-completed). */
  onChange: (next: UploadedImage[]) => void;
};

export function ImageUpload({
  userId,
  postDraftId,
  maxImages = DEFAULT_MAX_IMAGES,
  images,
  onChange,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errId = useId();

  // Stable draft id for this mount — used as the folder path so a single
  // composer session keeps all its uploads together (and re-uploads overwrite
  // cleanly via `upsert: true`).
  const draftId = useMemo(() => {
    if (postDraftId) return postDraftId;
    return typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }, [postDraftId]);

  // Revoke object URLs we created when the component unmounts so we don't leak
  // blobs. Listening to `images` because the parent may swap entries out.
  useEffect(() => {
    return () => {
      for (const img of images) {
        if (img.localPreview && img.localPreview.startsWith("blob:")) {
          URL.revokeObjectURL(img.localPreview);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const slotsLeft = Math.max(0, maxImages - images.length);
  const full = slotsLeft === 0;

  const openPicker = () => {
    if (busy || full) return;
    setError(null);
    inputRef.current?.click();
  };

  const onFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);

    const files = Array.from(fileList).slice(0, slotsLeft);
    if (files.length === 0) return;

    // Validate up-front so we don't half-upload a batch.
    for (const f of files) {
      if (!ACCEPTED_MIME.has(f.type)) {
        setError("Format non supporté. Utilise un fichier JPG, PNG ou WebP.");
        return;
      }
      if (f.size > MAX_RAW_BYTES) {
        setError("Fichier trop volumineux. La taille maximale est de 5 Mo.");
        return;
      }
    }

    setBusy(true);
    const supabase = supabaseBrowser();
    const startIndex = images.length;

    // Optimistically push local previews so the tiles appear instantly.
    let working: UploadedImage[] = [...images];
    const previewEntries: UploadedImage[] = files.map((f) => ({
      url: "",
      localPreview: URL.createObjectURL(f),
    }));
    working = [...working, ...previewEntries];
    onChange(working);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const position = startIndex + i;
        try {
          const processed = await downscaleImage(file, MAX_LONGEST_EDGE);
          const ext = extFor(processed.type);
          const path = `${userId}/${draftId}/${position}.${ext}`;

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
          const publicUrl = `${data.publicUrl}?v=${Date.now()}`;

          // Swap the matching preview entry in `working` for the uploaded one.
          const previewEntry = previewEntries[i];
          working = working.map((img) =>
            img === previewEntry ? { url: publicUrl } : img,
          );
          onChange(working);

          if (previewEntry.localPreview) {
            URL.revokeObjectURL(previewEntry.localPreview);
          }
        } catch (err) {
          // Drop this entry from the working set and surface the message.
          const previewEntry = previewEntries[i];
          working = working.filter((img) => img !== previewEntry);
          onChange(working);
          if (previewEntry.localPreview) {
            URL.revokeObjectURL(previewEntry.localPreview);
          }
          const message =
            err instanceof Error && err.message
              ? err.message
              : "Échec du téléversement. Réessaie.";
          setError(message);
        }
      }
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const removeAt = (index: number) => {
    const target = images[index];
    if (!target) return;
    if (target.localPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(target.localPreview);
    }
    const next = images.filter((_, i) => i !== index);
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Images de la publication"
      >
        {images.map((img, i) => {
          const src = img.url || img.localPreview;
          const uploading = !img.url;
          return (
            <div
              key={i}
              className="relative w-20 h-20 rounded-xl overflow-hidden border border-white/10 bg-surface-2 shrink-0"
            >
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt=""
                  className="w-full h-full object-cover"
                  draggable={false}
                />
              ) : null}
              {uploading && (
                <span
                  aria-hidden
                  className="absolute inset-0 flex items-center justify-center bg-black/45 text-white"
                >
                  <Loader2 className="w-5 h-5 animate-spin" />
                </span>
              )}
              <button
                type="button"
                onClick={() => removeAt(i)}
                aria-label={`Retirer l'image ${i + 1}`}
                className="absolute top-1 right-1 inline-flex items-center justify-center w-6 h-6 rounded-full bg-black/60 hover:bg-black/80 text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2.5} />
              </button>
            </div>
          );
        })}

        {!full && (
          <button
            type="button"
            onClick={openPicker}
            disabled={busy}
            aria-describedby={error ? errId : undefined}
            className="w-20 h-20 rounded-xl border border-dashed border-white/15 hover:border-primary/60 hover:bg-primary/5 text-text-muted hover:text-primary transition-colors flex flex-col items-center justify-center gap-1 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {busy ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <ImagePlus className="w-5 h-5" strokeWidth={1.8} />
                <span className="text-[11px] leading-tight">
                  Ajouter
                </span>
              </>
            )}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={(e) => void onFiles(e.target.files)}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      />

      <FieldError id={errId}>{error}</FieldError>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * downscaleImage — resize to max `maxEdge` px on the longest side, preserving
 * aspect ratio. Re-encodes JPEG 0.85 (PNG kept as PNG to preserve alpha).
 * Falls back to the original File if canvas operations fail (very old browsers).
 *
 * Post attachments need higher resolution than avatars (they're viewed at full
 * size in the detail page) — hence 2000 px vs avatar's 512 px.
 * ────────────────────────────────────────────────────────────────────────── */
async function downscaleImage(file: File, maxEdge: number): Promise<Blob> {
  if (typeof window === "undefined" || !("createImageBitmap" in window)) {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const longest = Math.max(bitmap.width, bitmap.height);
    if (longest <= maxEdge) {
      return file;
    }
    const scale = maxEdge / longest;
    const outWidth = Math.round(bitmap.width * scale);
    const outHeight = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, outWidth, outHeight);

    const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
    const quality = mime === "image/jpeg" ? 0.85 : undefined;

    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob(resolve, mime, quality),
    );
    return blob ?? file;
  } catch {
    return file;
  }
}

function extFor(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}
