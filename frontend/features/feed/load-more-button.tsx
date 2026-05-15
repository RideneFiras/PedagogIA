"use client";
import { Loader2 } from "lucide-react";

type Props = {
  loading: boolean;
  hasMore: boolean;
  onClick: () => void;
};

export function LoadMoreButton({ loading, hasMore, onClick }: Props) {
  if (!hasMore) return null;
  return (
    <div className="flex justify-center pt-2">
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="btn-outline text-sm"
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        {loading ? "Chargement…" : "Afficher plus"}
      </button>
    </div>
  );
}
