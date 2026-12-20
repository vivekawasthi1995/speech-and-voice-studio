import type { User } from "@supabase/supabase-js";
import { ENV } from "./site";

const USER_KEY = "vss-mock-user";
const SUB_KEY = "vss-mock-sub";

export interface MockSub {
  plan: "free" | "pro";
  proUntil: string | null;
  status: "active" | "cancelled" | "free";
}

export function isMockAuth(): boolean {
  return ENV.mockThirdParty || !ENV.supabaseUrl || !ENV.supabaseKey;
}

export function isMockPayments(): boolean {
  return ENV.mockThirdParty || !ENV.razorpayKeyId;
}

export function createDemoUser(): User {
  return {
    id: "mock-user-00000000-0000-0000-0000-000000000001",
    aud: "authenticated",
    role: "authenticated",
    email: "demo@voicestudio.local",
    app_metadata: { provider: "google", providers: ["google"] },
    user_metadata: {
      full_name: "Demo Performer",
      name: "Demo Performer",
    },
    created_at: new Date().toISOString(),
  } as User;
}

export function getMockUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function setMockUser(user: User | null) {
  if (typeof window === "undefined") return;
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new CustomEvent("vss:mock-auth", { detail: user }));
}

export function getMockSub(): MockSub {
  if (typeof window === "undefined") return { plan: "free", proUntil: null, status: "free" };
  try {
    const raw = localStorage.getItem(SUB_KEY);
    return raw ? (JSON.parse(raw) as MockSub) : { plan: "free", proUntil: null, status: "free" };
  } catch {
    return { plan: "free", proUntil: null, status: "free" };
  }
}

export function setMockSub(sub: MockSub) {
  if (typeof window === "undefined") return;
  localStorage.setItem(SUB_KEY, JSON.stringify(sub));
}
