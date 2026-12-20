import { Link, useParams } from "react-router";
import type { Route } from "./+types/guide-detail";
import { GUIDE_BY_SLUG, GUIDES } from "~/lib/guides-data";
import { buildMeta, canonical, jsonLd } from "~/lib/seo";
import { SITE } from "~/lib/site";

export function meta({ params }: Route.MetaArgs) {
  const g = params.slug ? GUIDE_BY_SLUG[params.slug] : undefined;
  if (!g) return buildMeta({ title: "Guide Not Found | Speech & Voice Studio", description: "Voice training guide.", path: "/guides" });
  return buildMeta({
    title: `${g.title} | ${SITE.name}`,
    description: g.description,
    path: `/guides/${g.slug}`,
  });
}

export default function GuideDetail() {
  const { slug } = useParams();
  const guide = slug ? GUIDE_BY_SLUG[slug] : undefined;

  if (!guide) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Guide not found</h1>
        <p className="mt-2 text-sm text-ink-400">Browse all our free Hindi &amp; English voice guides.</p>
        <Link to="/guides" className="btn-primary mt-5">All guides</Link>
      </div>
    );
  }

  const others = GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 3);
  const articleLd = jsonLd({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    dateModified: guide.updatedAt,
    datePublished: guide.updatedAt,
    author: { "@type": "Organization", name: SITE.name },
    publisher: { "@type": "Organization", name: SITE.name },
    mainEntityOfPage: canonical(`/guides/${guide.slug}`),
  });
  const faqLd =
    guide.faqs.length > 0
      ? jsonLd({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: guide.faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        })
      : null;

  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleLd }} />
      {faqLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqLd }} />}

      <div>
        <Link to="/guides" className="text-xs text-ink-400 hover:text-ink-200">← All guides</Link>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="chip">{guide.category}</span>
          <span className="text-ink-400">{guide.readMinutes} min read</span>
        </div>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{guide.title}</h1>
        {guide.hindiSubtitle && <p className="deva mt-2 text-base text-saffron-300">{guide.hindiSubtitle}</p>}
        <p className="mt-3 text-base text-ink-300">{guide.description}</p>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 border-teal-glow/30 bg-teal-glow/5">
        <span className="text-sm font-semibold text-ink-100">Try it live in your browser (free)</span>
        <Link to={guide.toolLink.to} className="btn-primary text-xs">{guide.toolLink.label}</Link>
      </div>

      <div className="space-y-6">
        {guide.sections.map((s) => (
          <section key={s.heading} className="space-y-3">
            <h2 className="text-xl font-bold text-ink-100">{s.heading}</h2>
            {s.paragraphs.map((p, i) => (
              <p key={i} className="text-sm leading-relaxed text-ink-200">{p}</p>
            ))}
            {s.bullets && (
              <ul className="space-y-2 rounded-2xl border border-ink-800 bg-ink-900/70 p-4 text-sm text-ink-200">
                {s.bullets.map((b, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-bold text-saffron-300">•</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {guide.faqs.length > 0 && (
        <section className="card space-y-4">
          <h2 className="text-lg font-bold">Frequently asked questions</h2>
          {guide.faqs.map((f) => (
            <div key={f.q}>
              <h3 className="text-sm font-semibold text-ink-100">{f.q}</h3>
              <p className="mt-1 text-sm text-ink-300">{f.a}</p>
            </div>
          ))}
        </section>
      )}

      <section className="card space-y-3 border-saffron-500/30 bg-gradient-to-br from-saffron-500/10 to-lotus-400/5 text-center">
        <h2 className="text-xl font-bold">Put this into a guided daily routine</h2>
        <p className="text-sm text-ink-300">
          Start with a free 5-minute Nadi Shodhana &amp; vocal clarity warm-up, or get a personalized 2-week to 90-day progression plan.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <Link to="/practice?type=quick&min=5" className="btn-ghost text-sm">Free 5-min warm-up</Link>
          <Link to="/start" className="btn-primary text-sm">Build my personalized plan</Link>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-ink-400">More voice guides</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {others.map((o) => (
            <Link key={o.slug} to={`/guides/${o.slug}`} className="card transition hover:border-saffron-500/40">
              <div className="text-[10px] font-bold uppercase text-saffron-300">{o.category}</div>
              <div className="mt-1 text-sm font-semibold leading-snug">{o.title}</div>
            </Link>
          ))}
        </div>
      </section>
    </article>
  );
}
