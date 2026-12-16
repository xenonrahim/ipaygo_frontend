import { configureStore, type Middleware } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import authReducer, {
  logout,
  setCredentials,
  startImpersonation,
  stopImpersonation,
} from "./authSlice";
import uiReducer from "./uiSlice";
import { apiSlice } from "./apiSlice";

const authCacheResetMiddleware: Middleware = (api) => (next) => (action) => {
  const result = next(action);
  if (
    logout.match(action) ||
    setCredentials.match(action) ||
    startImpersonation.match(action) ||
    stopImpersonation.match(action)
  ) {
    api.dispatch(apiSlice.util.resetApiState());
  }
  return result;
};

export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    [apiSlice.reducerPath]: apiSlice.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(apiSlice.middleware, authCacheResetMiddleware),
});

setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
