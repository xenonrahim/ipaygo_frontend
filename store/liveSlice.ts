import { createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";
import { SAMPLE_PAYMENTS, type SamplePayment } from "@/lib/sampleData";

interface LiveState {
  live: boolean;
  feed: SamplePayment[];
  lastId: string | null;
}

const MAX_FEED = 60;

const initialState: LiveState = {
  live: true,
  feed: SAMPLE_PAYMENTS,
  lastId: null,
};

const liveSlice = createSlice({
  name: "live",
  initialState,
  reducers: {
    toggleLive: (state, action: PayloadAction<boolean | undefined>) => {
      state.live = action.payload ?? !state.live;
    },
    pushPayment: {
      reducer: (state, action: PayloadAction<SamplePayment>) => {
        state.feed.unshift(action.payload);
        state.feed = state.feed.slice(0, MAX_FEED);
        state.lastId = action.payload.id;
      },
      prepare: (payment: SamplePayment) => ({ payload: payment }),
    },
  },
});

// Factory kept outside the reducer so it stays pure/serialisable.
const NAMES = [
  "Rahim Uddin", "Karim Hossain", "Sadia Afrin", "Tanvir Ahmed", "Nusrat Jahan",
  "Mahmud Hasan", "Farhana Islam", "Imran Khan", "Ayesha Siddiqua", "Rafsan Jani",
  "Mitu Akter", "Shakib Rahman", "Jarin Tasnim", "Nahid Islam", "Tasnuva Haque",
];
const METHODS = ["bKash", "Nagad", "Rocket", "Upay", "Card"] as const;
const STATUSES: SamplePayment["status"][] = [
  "COMPLETED", "COMPLETED", "COMPLETED", "PENDING", "PROCESSING", "FAILED",
];

export function generatePayment(): SamplePayment {
  const name = NAMES[Math.floor(Math.random() * NAMES.length)];
  const amount = (Math.floor(Math.random() * 120) + 3) * 100;
  return {
    id: "UP-" + nanoid(6).toUpperCase(),
    customer: name,
    email: name.split(" ")[0].toLowerCase() + "@example.com",
    method: METHODS[Math.floor(Math.random() * METHODS.length)],
    amount,
    fee: Math.round(amount * 0.018),
    status: STATUSES[Math.floor(Math.random() * STATUSES.length)],
    date: new Date().toISOString(),
  };
}

export const { toggleLive, pushPayment } = liveSlice.actions;
export default liveSlice.reducer;
