"use client";

import { useEffect } from "react";
import { useGetBrandSettingsQuery } from "@/store/apiSlice";

/**
 * Uses the logo uploaded in Brand Settings as the browser tab icon. Without a
 * logo the default brand mark (app/icon.svg) stays in place.
 */
export function BrandFavicon() {
  const { data } = useGetBrandSettingsQuery();
  const logo = data?.brand?.logo_url?.trim();

  useEffect(() => {
    if (!logo) return;
    const links = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]')
    );
    const previous = links.map((l) => l.href);
    if (links.length === 0) {
      const l = document.createElement("link");
      l.rel = "icon";
      document.head.appendChild(l);
      links.push(l);
      previous.push("");
    }
    links.forEach((l) => {
      l.href = logo;
      l.removeAttribute("type");
      l.removeAttribute("sizes");
    });
    return () => {
      links.forEach((l, i) => {
        if (previous[i]) l.href = previous[i];
      });
    };
  }, [logo]);

  return null;
}
