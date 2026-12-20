import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createDemoUser, isMockAuth, setMockUser } from "./mock";
import { ENV } from "./site";

let client: SupabaseClient | null = null;

/** Browser-only Supabase client (null during prerender, mock auth mode, or when env is missing). */
export function supabase(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (!ENV.supabaseUrl || !ENV.supabaseKey) return null;
  if (!client) {
    client = createClient(ENV.supabaseUrl, ENV.supabaseKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
    });
  }
  return client;
}

export async function signInWithGoogle(next = "/app"): Promise<{ mock?: boolean; next: string }> {
  if (isMockAuth()) {
    setMockUser(createDemoUser());
    return { mock: true, next };
  }
  const sb = supabase();
  if (!sb) throw new Error("Sign-in is not configured yet.");
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
  if (error) throw error;
  return { mock: false, next };
}

export async function signOut() {
  if (isMockAuth()) {
    setMockUser(null);
    return;
  }
  await supabase()?.auth.signOut();
}
