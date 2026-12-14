"use client";

import { useEffect, useState } from "react";
import { useGetBrandSettingsQuery, type BrandSettings } from "@/store/apiSlice";

const CACHE_KEY = "ng_brand_cache";

function readCachedBrand(): BrandSettings | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as BrandSettings;
  } catch {
    return null;
  }
}

export function useBrand() {
  const { data, isLoading } = useGetBrandSettingsQuery();
  const [cached, setCached] = useState<BrandSettings | null>(() => readCachedBrand());

  useEffect(() => {
    if (data?.brand) {
      setCached(data.brand);
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(data.brand));
      } catch {
        // Ignore quota errors
      }
    }
  }, [data]);

  const brand = data?.brand ?? cached;
  return {
    brand,
    isLoading: !brand && isLoading,
  };
}
