"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icons";
import { cn } from "@/lib/cn";

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  tone?: "default" | "danger";
  disabled?: boolean;
}

const MENU_WIDTH = 196;
const MAX_MENU_HEIGHT = 320;
const GAP = 6;
const EDGE = 8;

/** A lightweight dropdown action menu, rendered in a portal and anchored
 *  to its trigger, closing on outside click, Escape or scroll. It opens
 *  below the trigger, flips above when the viewport has no room there, and
 *  scrolls inside itself if it fits neither way — so the last item is always
 *  reachable on a row near the bottom of the screen. */
export function Menu({
  items,
  label = "Actions",
}: {
  items: (MenuItem | "divider")[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const id = useId();

  // A first guess, so the menu paints in roughly the right place; the
  // layout effect below corrects it once its real height is known.
  const place = () => {
    const b = btnRef.current?.getBoundingClientRect();
    if (!b) return;
    setPos({
      top: b.bottom + GAP,
      left: Math.max(EDGE, b.right - MENU_WIDTH),
      maxHeight: window.innerHeight - b.bottom - GAP - EDGE,
    });
  };

  // Measure the menu and decide which side of the trigger it belongs on.
  const reposition = useCallback(() => {
    const b = btnRef.current?.getBoundingClientRect();
    const m = menuRef.current;
    if (!b || !m) return;

    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const height = m.scrollHeight;
    const below = vh - b.bottom - GAP - EDGE;
    const above = b.top - GAP - EDGE;

    let top: number;
    let maxHeight: number;
    if (height <= below) {
      top = b.bottom + GAP;          // the usual case: hangs below
      maxHeight = below;
    } else if (height <= above) {
      top = b.top - GAP - height;    // no room below, so flip above
      maxHeight = above;
    } else {
      // Too tall either way: take the roomier side and scroll inside.
      maxHeight = Math.max(below, above);
      top = below >= above ? b.bottom + GAP : EDGE;
    }

    setPos({
      top: Math.max(EDGE, Math.min(top, vh - Math.min(height, maxHeight) - EDGE)),
      left: Math.max(EDGE, Math.min(b.right - MENU_WIDTH, vw - MENU_WIDTH - EDGE)),
      maxHeight: Math.min(maxHeight, MAX_MENU_HEIGHT),
    });
  }, []);

  useLayoutEffect(() => {
    if (open) reposition();
  }, [open, reposition]);

  const toggle = () => {
    if (!open) place();
    setOpen((v) => !v);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (
        !menuRef.current?.contains(e.target as Node) &&
        !btnRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className={cn(
          "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-white text-slate-500 transition-all hover:bg-slate-50 hover:text-slate-800",
          open && "border-brand-400 bg-brand-50 text-brand-700 shadow-ring"
        )}
      >
        <Icon.Dots width={16} height={16} />
      </button>

      {open && pos && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            id={id}
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: MENU_WIDTH,
              maxHeight: pos.maxHeight,
            }}
            className="z-50 animate-pop-in overflow-y-auto overscroll-contain rounded-xl border border-line bg-white p-1 shadow-pop"
          >
            {items.map((it, i) =>
              it === "divider" ? (
                <div key={`d${i}`} className="my-0.5 h-px bg-line-soft" />
              ) : (
                <button
                  key={it.label}
                  role="menuitem"
                  disabled={it.disabled}
                  onClick={() => {
                    setOpen(false);
                    it.onClick();
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                    it.tone === "danger"
                      ? "text-rose-600 hover:bg-rose-50"
                      : "text-slate-700 hover:bg-slate-50"
                  )}
                >
                  {it.icon && (
                    <span className={cn("shrink-0", it.tone === "danger" ? "text-rose-500" : "text-slate-400")}>
                      {it.icon}
                    </span>
                  )}
                  <span className="truncate">{it.label}</span>
                </button>
              )
            )}
          </div>,
          document.body
        )}
    </>
  );
}
