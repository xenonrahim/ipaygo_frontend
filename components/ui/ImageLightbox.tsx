"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icons";

export function ImageLightbox({
  src,
  alt,
  onClose,
}: {
  src: string | null;
  alt?: string;
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setZoom(1);
  }, [src]);

  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="mb-3 flex items-center gap-2 rounded-full bg-slate-900/90 px-3 py-1.5 text-xs text-white ring-1 ring-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        {alt && <span className="max-w-[200px] truncate font-medium text-slate-200">{alt}</span>}
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
          className="cursor-pointer rounded px-2 py-0.5 hover:bg-white/10"
          title="Zoom out"
        >
          −
        </button>
        <span className="min-w-[3.2rem] text-center font-mono text-[11px]">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
          className="cursor-pointer rounded px-2 py-0.5 hover:bg-white/10"
          title="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          className="cursor-pointer rounded px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/10"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onClose}
          className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-white hover:bg-white/20"
          aria-label="Close preview"
        >
          <Icon.X width={13} height={13} />
          Close
        </button>
      </div>
      <div
        className="max-h-[85vh] max-w-[92vw] overflow-auto rounded-xl bg-slate-900/50 p-2 ring-1 ring-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt ?? "Preview"}
          style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
          className="max-h-[80vh] max-w-[88vw] rounded-lg object-contain transition-transform duration-150"
        />
      </div>
    </div>
  );
}
