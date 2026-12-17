const DEFAULT_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <defs>
    <linearGradient id="gw" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
      <stop stop-color="#6366f1"/>
      <stop offset="1" stop-color="#4338ca"/>
    </linearGradient>
  </defs>
  <rect width="32" height="32" rx="9" fill="url(#gw)"/>
  <path d="M21.5 12.5A6.2 6.2 0 0 0 10 15.9a6.2 6.2 0 0 0 11.5 3.3M16.2 16h5.6" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
</svg>`;

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

function defaultIconResponse(): Response {
  return new Response(DEFAULT_ICON_SVG, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml",
      ...NO_CACHE_HEADERS,
    },
  });
}

function parseDataUrl(dataUrl: string): { mime: string; body: Uint8Array } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+)(?:;[^,]*)?(;base64)?,([\s\S]*)$/);
  if (!match) return null;
  const [, mime, isBase64, payload] = match;
  if (isBase64) {
    return { mime, body: Uint8Array.from(Buffer.from(payload, "base64")) };
  }
  return { mime, body: new TextEncoder().encode(decodeURIComponent(payload)) };
}

/**
 * Fetches the configured brand logo from the backend and returns it as an
 * HTTP icon response, falling back to the default gateway SVG mark.
 */
export async function getBrandIconResponse(): Promise<Response> {
  const backendUrl =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") || "http://127.0.0.1:8081";

  try {
    const res = await fetch(`${backendUrl}/api/brand-settings`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return defaultIconResponse();

    const json = (await res.json()) as { brand?: { logo_url?: string } };
    const logoUrl = json?.brand?.logo_url?.trim();
    if (!logoUrl) return defaultIconResponse();

    if (logoUrl.startsWith("data:")) {
      const parsed = parseDataUrl(logoUrl);
      if (!parsed) return defaultIconResponse();
      return new Response(Buffer.from(parsed.body), {
        status: 200,
        headers: {
          "Content-Type": parsed.mime,
          ...NO_CACHE_HEADERS,
        },
      });
    }

    if (logoUrl.startsWith("http://") || logoUrl.startsWith("https://")) {
      const imgRes = await fetch(logoUrl, {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (!imgRes.ok) return defaultIconResponse();
      const contentType = imgRes.headers.get("content-type") || "image/png";
      const buf = await imgRes.arrayBuffer();
      return new Response(buf, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          ...NO_CACHE_HEADERS,
        },
      });
    }
  } catch {
    // Fall back to default icon when backend is unavailable
  }

  return defaultIconResponse();
}
