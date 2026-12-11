import { createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";

export type NoticeTone = "success" | "info" | "warning" | "danger";

export interface Notice {
  id: string;
  tone: NoticeTone;
  title: string;
  body?: string;
  createdAt: number;
  read: boolean;
}

export interface Toast {
  id: string;
  tone: NoticeTone;
  title: string;
  body?: string;
}

interface UiState {
  sidebarOpen: boolean;   // mobile drawer
  sidebarCollapsed: boolean; // desktop rail
  notices: Notice[];
  toasts: Toast[];
}

const NOTICE_KEY = "new_gateway_notices";
const RAIL_KEY = "new_gateway_rail";
const MAX_NOTICES = 40;

function persist(notices: Notice[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(NOTICE_KEY, JSON.stringify(notices.slice(0, MAX_NOTICES)));
  } catch {
    /* quota — ignore */
  }
}

const initialState: UiState = {
  sidebarOpen: false,
  sidebarCollapsed: false,
  notices: [],
  toasts: [],
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    hydrateUi: (state) => {
      if (typeof window === "undefined") return;
      try {
        const raw = localStorage.getItem(NOTICE_KEY);
        if (raw) state.notices = JSON.parse(raw);
      } catch {
        localStorage.removeItem(NOTICE_KEY);
      }
      state.sidebarCollapsed = localStorage.getItem(RAIL_KEY) === "1";
    },

    toggleSidebar: (state, action: PayloadAction<boolean | undefined>) => {
      state.sidebarOpen = action.payload ?? !state.sidebarOpen;
    },
    toggleRail: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      if (typeof window !== "undefined") {
        localStorage.setItem(RAIL_KEY, state.sidebarCollapsed ? "1" : "0");
      }
    },

    /** Push an event into the notification centre (persisted). */
    notify: {
      reducer: (state, action: PayloadAction<Notice>) => {
        state.notices.unshift(action.payload);
        state.notices = state.notices.slice(0, MAX_NOTICES);
        persist(state.notices);
      },
      prepare: (input: { tone?: NoticeTone; title: string; body?: string }) => ({
        payload: {
          id: nanoid(),
          tone: input.tone ?? "info",
          title: input.title,
          body: input.body,
          createdAt: Date.now(),
          read: false,
        } satisfies Notice,
      }),
    },
    markAllRead: (state) => {
      state.notices = state.notices.map((n) => ({ ...n, read: true }));
      persist(state.notices);
    },
    markRead: (state, action: PayloadAction<string>) => {
      const n = state.notices.find((x) => x.id === action.payload);
      if (n) n.read = true;
      persist(state.notices);
    },
    clearNotices: (state) => {
      state.notices = [];
      persist(state.notices);
    },

    /** Ephemeral toast. */
    pushToast: {
      reducer: (state, action: PayloadAction<Toast>) => {
        state.toasts.push(action.payload);
      },
      prepare: (input: { tone?: NoticeTone; title: string; body?: string }) => ({
        payload: {
          id: nanoid(),
          tone: input.tone ?? "success",
          title: input.title,
          body: input.body,
        } satisfies Toast,
      }),
    },
    dismissToast: (state, action: PayloadAction<string>) => {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const {
  hydrateUi,
  toggleSidebar,
  toggleRail,
  notify,
  markAllRead,
  markRead,
  clearNotices,
  pushToast,
  dismissToast,
} = uiSlice.actions;

export default uiSlice.reducer;
