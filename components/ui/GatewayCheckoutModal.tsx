"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icons";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export function GatewayIframe({
  src,
  title = "New Gateway Payment Checkout",
  heightClass = "h-[540px]",
}: {
  src: string;
  title?: string;
  heightClass?: string;
}) {
  const [iframeLoading, setIframeLoading] = useState(true);

  useEffect(() => {
    setIframeLoading(true);
  }, [src]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-canvas">
      {iframeLoading && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white/95 backdrop-blur-[1px]"
        >
          <span className="h-8 w-8 animate-spin rounded-full border-[2.5px] border-brand-600 border-t-transparent" />
          <div className="text-center">
            <p className="text-[13.5px] font-semibold text-slate-900">
              Loading payment gateway...
            </p>
            <p className="mt-0.5 text-[12px] text-slate-500">
              Connecting to secure checkout session
            </p>
          </div>
        </div>
      )}
      <iframe
        key={src}
        src={src}
        title={title}
        onLoad={() => setIframeLoading(false)}
        className={cn(
          heightClass,
          "w-full border-0 transition-opacity duration-200",
          iframeLoading ? "opacity-0" : "opacity-100"
        )}
      />
    </div>
  );
}

export function GatewayCheckoutModal({
  open,
  onClose,
  paymentPath,
  loading = false,
  error = null,
  title = "Payment Gateway Checkout",
  subtitle = "Complete the payment inside the gateway frame below",
  onBack,
}: {
  open: boolean;
  onClose: () => void;
  paymentPath: string | null;
  loading?: boolean;
  error?: string | null;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle}>
      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex h-[540px] flex-col items-center justify-center gap-3 rounded-xl border border-line bg-white"
        >
          <span className="h-8 w-8 animate-spin rounded-full border-[2.5px] border-brand-600 border-t-transparent" />
          <div className="text-center">
            <p className="text-[13.5px] font-semibold text-slate-900">
              Initializing payment gateway...
            </p>
            <p className="mt-0.5 text-[12px] text-slate-500">
              Creating secure checkout session
            </p>
          </div>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-rose-200 bg-rose-50/50 px-6 py-12 text-center">
          <p className="text-[13.5px] font-semibold text-rose-700">{error}</p>
          <div className="flex items-center gap-2">
            {onBack && (
              <Button size="sm" variant="secondary" onClick={onBack}>
                ← Back
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : paymentPath ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {onBack ? (
              <Button size="sm" variant="ghost" onClick={onBack}>
                ← Back to form
              </Button>
            ) : (
              <span className="text-[12px] font-medium text-slate-500">
                Live Gateway Frame
              </span>
            )}
            <Link href={paymentPath} target="_blank">
              <Button size="sm" variant="secondary">
                Open in full tab
                <Icon.ChevronRight width={13} height={13} />
              </Button>
            </Link>
          </div>
          <GatewayIframe src={paymentPath} heightClass="h-[520px]" />
        </div>
      ) : null}
    </Modal>
  );
}
