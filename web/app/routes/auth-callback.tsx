import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import type { Route } from "./+types/auth-callback";
import { supabase } from "~/lib/supabase";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Signing in… | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/app";
  return raw;
}

export default function AuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const errorDesc = params.get("error_description");
    if (errorDesc) {
      setErr(errorDesc);
      return;
    }
    const next = safeNext(params.get("next"));
    const sb = supabase();
    if (!sb) {
      navigate(next, { replace: true });
      return;
    }

    let done = false;
    const go = () => {
      if (!done) {
        done = true;
        navigate(next, { replace: true });
      }
    };

    const { data: sub } = sb.auth.onAuthStateChange((_ev, session) => {
      if (session) go();
    });

    const code = params.get("code");
    sb.auth.getSession().then(async ({ data }) => {
      if (data.session) return go();
      if (code) {
        const { error } = await sb.auth.exchangeCodeForSession(code);
        if (error) {
          setErr(error.message);
          return;
        }
        go();
      } else {
        setTimeout(() => go(), 1500);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, [params, navigate]);

  if (err) {
    return (
      <div className="mx-auto max-w-md p-6 pt-20 text-center">
        <h1 className="text-xl font-bold">Sign-in didn't finish</h1>
        <p className="mt-2 text-sm text-red-400">{err}</p>
        <Link to="/account" className="btn-primary mt-6">Try again</Link>
      </div>
    );
  }

  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-ink-600 border-t-saffron-500" />
        <p className="mt-4 text-sm text-ink-300">Signing you in…</p>
      </div>
    </div>
  );
}
