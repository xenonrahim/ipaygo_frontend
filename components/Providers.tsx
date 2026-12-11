"use client";

import { useEffect } from "react";
import { Provider } from "react-redux";
import { store } from "@/store/store";
import { hydrateAuth } from "@/store/authSlice";
import { hydrateUi } from "@/store/uiSlice";
import { ToastHost } from "@/components/shell/ToastHost";

export function Providers({ children }: { children: React.ReactNode }) {
  // Must run in an effect, not during render: reading localStorage while
  // rendering would make the first client render diverge from the server's
  // and break hydration. `hydrated` gates the UI until this lands.
  useEffect(() => {
    store.dispatch(hydrateAuth());
    store.dispatch(hydrateUi());
  }, []);

  return (
    <Provider store={store}>
      {children}
      <ToastHost />
    </Provider>
  );
}
