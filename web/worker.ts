export interface Env {
  ASSETS: {
    fetch: (request: Request | URL) => Promise<Response>;
  };
}

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), geolocation=(), payment=(self), microphone=(self)",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://static.cloudflareinsights.com https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.razorpay.com https://lumberjack.razorpay.com https://*.hf.space https://*.modal.run https://www.google-analytics.com https://cloudflareinsights.com",
    "frame-src https://api.razorpay.com https://checkout.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join("; "),
};

function withSecurityHeaders(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(k)) headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const res = await env.ASSETS.fetch(request);
    if (res.status !== 404) return withSecurityHeaders(res);

    const url = new URL(request.url);
    const accept = request.headers.get("accept") ?? "";
    const looksLikeFile = /\.[a-z0-9]+$/i.test(url.pathname);

    if (request.method === "GET" && !looksLikeFile && accept.includes("text/html")) {
      const fallback = await env.ASSETS.fetch(new URL("/__spa-fallback.html", request.url));
      return withSecurityHeaders(
        new Response(fallback.body, {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
          },
        }),
      );
    }

    return withSecurityHeaders(res);
  },
};
