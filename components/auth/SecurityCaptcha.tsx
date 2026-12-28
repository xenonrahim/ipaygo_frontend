"use client";

import { useCallback, useEffect, useState } from "react";
import { useLazyGetCaptchaQuery } from "@/store/apiSlice";

interface SecurityCaptchaProps {
  answer: string;
  onAnswerChange: (value: string) => void;
  onCaptchaIdChange: (id: string) => void;
  refreshKey?: number;
}

export function SecurityCaptcha({
  answer,
  onAnswerChange,
  onCaptchaIdChange,
  refreshKey = 0,
}: SecurityCaptchaProps) {
  const [fetchCaptcha, { isFetching }] = useLazyGetCaptchaQuery();
  const [image, setImage] = useState<string>("");
  const [totalSec, setTotalSec] = useState<number>(120);
  const [remaining, setRemaining] = useState<number>(120);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const loadNew = useCallback(async () => {
    setLoadErr(null);
    onAnswerChange("");
    try {
      const res = await fetchCaptcha(undefined, false).unwrap();
      setImage(res.image);
      onCaptchaIdChange(res.captcha_id);
      const ttl = res.expires_in > 0 ? res.expires_in : 120;
      setTotalSec(ttl);
      setRemaining(ttl);
    } catch {
      setLoadErr("Could not load security check. Click refresh to retry.");
      onCaptchaIdChange("");
    }
  }, [fetchCaptcha, onAnswerChange, onCaptchaIdChange]);

  // Initial load & parent-triggered refresh (e.g. after failed submit)
  useEffect(() => {
    void loadNew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  // Countdown timer; auto-refresh when expired
  useEffect(() => {
    if (!image) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          void loadNew();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [image, loadNew]);

  const mins = Math.floor(remaining / 60);
  const secs = String(remaining % 60).padStart(2, "0");
  const pct = totalSec > 0 ? Math.max(0, Math.min(100, (remaining / totalSec) * 100)) : 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            className="text-blue-600"
            aria-hidden="true"
          >
            <path
              d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z"
              fill="currentColor"
            />
            <path d="M12 4.18L18 6.43v4.66c0 3.97-2.61 7.72-6 8.81V4.18z" fill="#ffffff" fillOpacity="0.88" />
          </svg>
          <span className="text-[14px] font-semibold tracking-[-0.01em] text-slate-900">
            Security check
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[12.5px] font-medium tabular-nums text-slate-500">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          <span>{`${mins}:${secs}`}</span>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
        <div className="flex flex-1 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex h-[52px] flex-1 items-center justify-center px-2">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                alt="Math security challenge"
                draggable={false}
                className="h-[46px] w-[172px] select-none object-contain"
              />
            ) : (
              <span className="text-[12px] text-slate-400">
                {loadErr ? "Failed to load" : "Loading…"}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void loadNew()}
            disabled={isFetching}
            title="Refresh security check"
            aria-label="Refresh security check"
            className="flex w-11 shrink-0 cursor-pointer items-center justify-center border-l border-slate-200 text-blue-600 transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={isFetching ? "animate-spin" : ""}
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
          </button>
        </div>

        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value.replace(/[^0-9-]/g, ""))}
          placeholder="Answer"
          aria-label="Security check answer"
          className="h-[52px] w-full rounded-xl border border-slate-200 bg-white px-4 text-center text-[15px] font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:border-blue-500 focus:shadow-ring focus:outline-none sm:w-[138px]"
        />
      </div>

      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-200/80">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-500 transition-[width] duration-1000 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </div>

      <p className="mt-2 text-[12px] text-slate-500">
        {loadErr ?? "Add (+) or subtract (-) the two numbers and enter the answer"}
      </p>
    </div>
  );
}
