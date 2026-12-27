const HOST_PREFIX = /^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\//i;
const USERNAME = /^[a-z][a-z0-9_]{3,31}$/i;
const PHONE = /^\+\d{7,15}$/;
const INVITE = /^(?:\+|joinchat\/)[\w-]{10,}$/;

/**
 * Turns whatever an admin typed (@username, t.me link, invite link, or phone
 * number with country code) into a safe https://t.me URL. Returns null when the
 * value is not a Telegram contact, so other URLs can never reach an href.
 */
export function telegramHref(value?: string | null): string | null {
  const input = value?.trim();
  if (!input) return null;

  const path = input
    .replace(HOST_PREFIX, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "")
    .replace(/^@/, "");

  if (USERNAME.test(path) || INVITE.test(path)) return `https://t.me/${path}`;

  const phone = path.replace(/[\s()-]/g, "");
  return PHONE.test(phone) ? `https://t.me/${phone}` : null;
}
