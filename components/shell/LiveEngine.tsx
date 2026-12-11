"use client";

import { useEffect, useRef } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { generatePayment, pushPayment, toggleLive } from "@/store/liveSlice";
import { notify, pushToast } from "@/store/uiSlice";

/**
 * Simulates real-time incoming payments while the user is signed in and the
 * "Live" switch is on. Replace this with a WebSocket / SSE subscription to a
 * real /api/payments/stream endpoint when the backend provides one.
 */
export function LiveEngine() {
  const dispatch = useAppDispatch();
  const live = useAppSelector((s) => s.live.live);
  const token = useAppSelector((s) => s.auth.token);
  const canSee = useAppSelector(
    (s) => s.auth.permissions.includes("transactions:read")
  );
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!live || !token || !canSee) return;

    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const p = generatePayment();
      dispatch(pushPayment(p));
      if (p.status === "COMPLETED") {
        dispatch(
          pushToast({
            tone: "success",
            title: `Payment received · ৳${p.amount.toLocaleString()}`,
            body: `${p.customer} via ${p.method}`,
          })
        );
        dispatch(
          notify({
            tone: "success",
            title: `Payment ৳${p.amount.toLocaleString()} from ${p.customer}`,
            body: `${p.method} · ${p.id}`,
          })
        );
      }
      // Random cadence between 6s and 12s for a natural feel.
      timer.current = setTimeout(tick, 6000 + Math.random() * 6000);
    };

    timer.current = setTimeout(tick, 4000);
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [live, token, canSee, dispatch]);

  return null;
}

/** Small on/off pill shown on payment surfaces. */
export function LiveToggle() {
  const dispatch = useAppDispatch();
  const live = useAppSelector((s) => s.live.live);

  return (
    <button
      onClick={() => dispatch(toggleLive())}
      className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[12.5px] font-medium transition-all ${
        live
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-line bg-white text-slate-500 hover:bg-slate-50"
      }`}
    >
      <span className="relative flex h-2 w-2">
        {live && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        )}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${
            live ? "bg-emerald-500" : "bg-slate-400"
          }`}
        />
      </span>
      {live ? "Live" : "Paused"}
    </button>
  );
}
