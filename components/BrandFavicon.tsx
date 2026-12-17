"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useBrand } from "@/lib/useBrand";

const ICON_SELECTOR =
  'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]';

/**
 * Keeps the browser tab icon synchronized with the logo uploaded in Brand
 * Settings across initial load, live updates, and client-side navigation.
 */
export function BrandFavicon() {
  const { brand } = useBrand();
  const pathname = usePathname();
  const logo = brand?.logo_url?.trim();

  useEffect(() => {
    const targetHref = logo || "/brand-icon";
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>(ICON_SELECTOR));

    if (links.length === 0) {
      const link = document.createElement("link");
      link.rel = "icon";
      link.href = targetHref;
      document.head.appendChild(link);
      return;
    }

    const mimeMatch = targetHref.match(/^data:(image\/[a-zA-Z0-9.+-]+)/);
    links.forEach((link) => {
      if (link.href !== targetHref) {
        link.href = targetHref;
      }
      if (mimeMatch) {
        link.type = mimeMatch[1];
      } else {
        link.removeAttribute("type");
      }
      link.removeAttribute("sizes");
    });
  }, [logo, pathname]);

  return null;
}
