import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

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

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const secret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
  if (!secret) return new Response("Webhook secret not configured", { status: 503 });

  const rawBody = await req.text();
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  const expected = await hmacSha256Hex(secret, rawBody);
  if (!timingSafeEqualHex(expected, sig)) {
    return new Response("Invalid signature", { status: 400 });
  }

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const eventId = req.headers.get("x-razorpay-event-id") ?? null;
  const eventType = String(event.event ?? "");

  await admin
    .from("payment_events")
    .upsert({ event_id: eventId, event: eventType, payload: event }, { onConflict: "event_id", ignoreDuplicates: true });

  const payload = event.payload as { subscription?: { entity?: Record<string, unknown> } } | undefined;
  const sub = payload?.subscription?.entity;
  const subId = sub?.id ? String(sub.id) : null;
  if (!subId) return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });

  const notes = (sub?.notes as Record<string, unknown> | undefined) ?? {};
  let userId = notes.user_id ? String(notes.user_id) : null;
  const tierRaw = notes.tier ? String(notes.tier) : "monthly";
  const tier = tierRaw === "quarterly" || tierRaw === "yearly" ? tierRaw : "monthly";
  const currency = notes.currency === "USD" ? "USD" : "INR";
  const fallbackDays = tier === "yearly" ? 366 : tier === "quarterly" ? 92 : 31;

  if (!userId) {
    const { data: existing } = await admin
      .from("subscriptions")
      .select("user_id")
      .eq("razorpay_subscription_id", subId)
      .maybeSingle();
    userId = existing?.user_id ?? null;
  }

  const currentStart = typeof sub?.current_start === "number" ? new Date(sub.current_start * 1000).toISOString() : null;
  const currentEnd = typeof sub?.current_end === "number" ? new Date(sub.current_end * 1000).toISOString() : null;

  if (userId) {
    await admin.from("subscriptions").upsert(
      {
        user_id: userId,
        razorpay_subscription_id: subId,
        razorpay_plan_id: sub?.plan_id ? String(sub.plan_id) : null,
        status: sub?.status ? String(sub.status) : eventType,
        currency,
        billing_interval: tier,
        current_start: currentStart,
        current_end: currentEnd,
        raw: sub,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "razorpay_subscription_id" },
    );

    if (["subscription.authenticated", "subscription.activated", "subscription.charged"].includes(eventType)) {
      const proUntil = currentEnd ?? new Date(Date.now() + fallbackDays * 86400_000).toISOString();
      await admin
        .from("profiles")
        .update({ plan: "pro", pro_until: proUntil, updated_at: new Date().toISOString() })
        .eq("id", userId);
    } else if (["subscription.halted", "subscription.expired"].includes(eventType)) {
      const { data: prof } = await admin.from("profiles").select("pro_until").eq("id", userId).maybeSingle();
      const expired = !prof?.pro_until || new Date(prof.pro_until).getTime() <= Date.now();
      if (expired) {
        await admin.from("profiles").update({ plan: "free", updated_at: new Date().toISOString() }).eq("id", userId);
      }
    }
  }

  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
});
