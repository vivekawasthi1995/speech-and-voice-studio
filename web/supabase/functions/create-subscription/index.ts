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

type Tier = "monthly" | "quarterly" | "yearly";
type Currency = "INR" | "USD";

function resolvePlanId(currency: Currency, tier: Tier): string | undefined {
  const key = `RAZORPAY_PLAN_${currency}_${tier.toUpperCase()}`;
  return Deno.env.get(key) || (currency === "INR" && tier === "monthly" ? Deno.env.get("RAZORPAY_PLAN_ID") : undefined);
}

const TOTAL_COUNTS: Record<Tier, number> = {
  monthly: 120,
  quarterly: 40,
  yearly: 10,
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const body = (await req.json().catch(() => ({}))) as { tier?: string; currency?: string };
  const tier: Tier = body.tier === "quarterly" || body.tier === "yearly" ? body.tier : "monthly";
  const currency: Currency = body.currency === "USD" ? "USD" : "INR";

  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  const planId = resolvePlanId(currency, tier);
  if (!keyId || !keySecret || !planId) {
    return json(
      { error: `Razorpay secrets (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_PLAN_${currency}_${tier.toUpperCase()}) not configured yet.` },
      503,
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Unauthorized" }, 401);

  const basic = btoa(`${keyId}:${keySecret}`);
  const rzpRes = await fetch("https://api.razorpay.com/v1/subscriptions", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      plan_id: planId,
      total_count: TOTAL_COUNTS[tier],
      quantity: 1,
      customer_notify: 1,
      notes: { user_id: user.id, tier, currency },
    }),
  });

  const sub = await rzpRes.json();
  if (!rzpRes.ok || !sub.id) {
    return json({ error: sub?.error?.description ?? "Could not create Razorpay subscription" }, 502);
  }

  const admin = createClient(supabaseUrl, serviceKey);
  await admin.from("subscriptions").upsert(
    {
      user_id: user.id,
      razorpay_subscription_id: sub.id,
      razorpay_plan_id: planId,
      currency,
      billing_interval: tier,
      status: sub.status ?? "created",
      raw: sub,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "razorpay_subscription_id" },
  );

  return json({ subscription_id: sub.id, key_id: keyId, tier, currency });
});
