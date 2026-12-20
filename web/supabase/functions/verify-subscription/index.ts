import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-razorpay-signature, x-razorpay-event-id",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const FALLBACK_DAYS: Record<string, number> = { monthly: 31, quarterly: 92, yearly: 366 };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!keyId || !keySecret) return json({ error: "Razorpay secrets not configured." }, 503);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Unauthorized" }, 401);

  const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = await req.json();
  if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature) {
    return json({ error: "Missing payment verification fields" }, 400);
  }

  const expected = await hmacSha256Hex(keySecret, `${razorpay_payment_id}|${razorpay_subscription_id}`);
  if (!timingSafeEqualHex(expected, String(razorpay_signature))) {
    return json({ error: "Invalid payment signature" }, 400);
  }

  const basic = btoa(`${keyId}:${keySecret}`);
  const rzpRes = await fetch(`https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(razorpay_subscription_id)}`, {
    headers: { Authorization: `Basic ${basic}` },
  });
  const sub = await rzpRes.json();
  if (!rzpRes.ok) return json({ error: "Could not verify subscription with Razorpay" }, 502);

  if (sub?.notes?.user_id && sub.notes.user_id !== user.id) {
    return json({ error: "Subscription does not belong to this user" }, 403);
  }

  const tier = String(sub?.notes?.tier ?? "monthly");
  const currency = sub?.notes?.currency === "USD" ? "USD" : "INR";
  const days = FALLBACK_DAYS[tier] ?? 31;
  const proUntil = sub.current_end
    ? new Date(sub.current_end * 1000).toISOString()
    : new Date(Date.now() + days * 86400_000).toISOString();

  const admin = createClient(supabaseUrl, serviceKey);
  await admin.from("subscriptions").upsert(
    {
      user_id: user.id,
      razorpay_subscription_id,
      razorpay_plan_id: sub.plan_id ?? null,
      currency,
      billing_interval: tier === "quarterly" || tier === "yearly" ? tier : "monthly",
      status: sub.status ?? "active",
      current_start: sub.current_start ? new Date(sub.current_start * 1000).toISOString() : null,
      current_end: proUntil,
      raw: sub,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "razorpay_subscription_id" },
  );

  await admin
    .from("profiles")
    .update({ plan: "pro", pro_until: proUntil, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  return json({ plan: "pro", pro_until: proUntil });
});
