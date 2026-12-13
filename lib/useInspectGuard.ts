"use client";

import { useEffect } from "react";

/**
 * Discourages casual inspection of the customer checkout page: blocks the
 * right-click menu and the usual DevTools / view-source shortcuts.
 *
 * This is a deterrent only. Anyone can still open DevTools from the browser
 * menu, so nothing secret may ever rely on it — the server must (and does)
 * enforce every check itself.
 */
export function useInspectGuard(enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const blocked =
        key === "f12" ||
        // Ctrl/Cmd + Shift + I / J / C  (DevTools, console, element picker)
        (mod && e.shiftKey && ["i", "j", "c"].includes(key)) ||
        // Cmd + Option + I / J / C on macOS
        (e.metaKey && e.altKey && ["i", "j", "c"].includes(key)) ||
        // Ctrl/Cmd + U  (view source)
        (mod && !e.shiftKey && key === "u");
      if (blocked) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    // Dragging page text/images out is another way to lift content.
    const onDragStart = (e: DragEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === "IMG") e.preventDefault();
    };

    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("dragstart", onDragStart);
    return () => {
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("dragstart", onDragStart);
    };
  }, [enabled]);
}
