import { Link } from "react-router";

export function meta() {
  return [{ title: "Page not found | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-24 text-center">
      <div className="text-5xl font-extrabold text-saffron-400">404</div>
      <h1 className="mt-2 text-2xl font-bold">Page not found</h1>
      <p className="mt-2 text-sm text-ink-300">The page you requested doesn't exist.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link to="/" className="btn-primary">Go home</Link>
        <Link to="/app" className="btn-ghost">Open app</Link>
      </div>
    </main>
  );
}
