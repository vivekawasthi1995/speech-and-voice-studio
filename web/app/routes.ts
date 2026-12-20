import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  // Public, pre-rendered (SEO + viral free voice tools & bilingual guides)
  layout("routes/public-layout.tsx", [
    index("routes/home.tsx"),
    route("tools", "routes/tools.tsx"),
    route("tools/voice-pitch", "routes/tools.voice-pitch.tsx"),
    route("tools/volume-meter", "routes/tools.volume-meter.tsx"),
    route("tools/breath-pace", "routes/tools.breath-pace.tsx"),
    route("guides", "routes/guides.tsx"),
    route("guides/:slug", "routes/guide-detail.tsx"),
    route("pricing", "routes/pricing.tsx"),
    route("help", "routes/help.tsx"),
    route("about", "routes/about.tsx"),
    route("contact", "routes/contact.tsx"),
    route("privacy", "routes/legal.privacy.tsx"),
    route("terms", "routes/legal.terms.tsx"),
    route("refund-policy", "routes/legal.refund.tsx"),
  ]),

  // App (client-side SPA; exercise bank served from backend & gated behind signed-in Pro)
  route("start", "routes/onboarding.tsx"),
  route("auth/callback", "routes/auth-callback.tsx"),
  route("practice", "routes/practice.tsx"),
  layout("routes/app-layout.tsx", [
    route("app", "routes/app-today.tsx"),
    route("plan", "routes/plan.tsx"),
    route("routines", "routes/routines.tsx"),
    route("routines/:id", "routes/routine-edit.tsx"),
    route("exercises", "routes/exercises.tsx"),
    route("exercises/:id", "routes/exercise-detail.tsx"),
    route("vocab", "routes/vocab.tsx"),
    route("voice-check", "routes/voice-check.tsx"),
    route("progress", "routes/progress.tsx"),
    route("account", "routes/account.tsx"),
  ]),

  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
