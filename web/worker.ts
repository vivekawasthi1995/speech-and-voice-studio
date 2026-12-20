export interface Env {
  ASSETS: {
    fetch: (request: Request | URL) => Promise<Response>;
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const res = await env.ASSETS.fetch(request);
    if (res.status !== 404) return res;

    const url = new URL(request.url);
    const accept = request.headers.get("accept") ?? "";
    const looksLikeFile = /\.[a-z0-9]+$/i.test(url.pathname);

    if (request.method === "GET" && !looksLikeFile && accept.includes("text/html")) {
      const fallback = await env.ASSETS.fetch(new URL("/__spa-fallback.html", request.url));
      return new Response(fallback.body, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
        },
      });
    }

    return res;
  },
};
