"use client";

import { Suspense, useEffect } from "react";
import { Provider } from "react-redux";
import { store } from "@/store/store";
import { hydrateAuth } from "@/store/authSlice";
import { apiSlice } from "@/store/apiSlice";
import { hydrateUi } from "@/store/uiSlice";
import { ToastHost } from "@/components/shell/ToastHost";
import { BrandFavicon } from "@/components/BrandFavicon";

function AuthHydrator() {
  useEffect(() => {
    if (!store.getState().auth.hydrated) {
      store.dispatch(hydrateAuth());
      store.dispatch(hydrateUi());
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === "new_gateway_auth") {
        store.dispatch(hydrateAuth());
        if (!e.newValue) {
          store.dispatch(apiSlice.util.resetApiState());
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <AuthHydrator />
      <Suspense fallback={null}>
        <BrandFavicon />
      </Suspense>
      {children}
      <ToastHost />
    </Provider>
  );
}
