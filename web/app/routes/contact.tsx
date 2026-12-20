import type { Route } from "./+types/contact";
import { SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: "Contact Us",
    description: "Get in touch with Speech & Voice Studio for support, billing queries or feedback.",
    path: "/contact",
  });
}

export default function Contact() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-12">
      <h1 className="text-3xl font-extrabold">Contact us</h1>
      <p className="text-ink-300">Have feedback, a bug report, or a billing question? Reach out anytime.</p>
      <div className="card space-y-3 text-sm">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-ink-400">Email</div>
          <a href={`mailto:${SITE.supportEmail}`} className="text-lg font-semibold text-saffron-300 hover:underline">
            {SITE.supportEmail}
          </a>
        </div>
        <p className="text-ink-400">We typically reply within 1–2 business days. For billing questions, please include the Google email you signed in with.</p>
      </div>
    </main>
  );
}
