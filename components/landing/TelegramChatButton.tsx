"use client";

import { useBrand } from "@/lib/useBrand";
import { telegramHref } from "@/lib/telegram";
import { Icon } from "@/components/ui/Icons";

/** Floating Telegram chat shortcut, managed from Brand Settings. */
export function TelegramChatButton() {
  const { brand } = useBrand();
  const href = telegramHref(brand?.telegram_link);

  if (!href || brand?.telegram_enabled === false) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on Telegram (opens in a new tab)"
      title="Chat on Telegram"
      className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#229ED9] text-white shadow-lg transition-colors hover:bg-[#1c8abf] sm:bottom-6 sm:right-6"
    >
      <Icon.Telegram width={28} height={28} />
    </a>
  );
}
