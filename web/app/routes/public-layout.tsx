import { Link, NavLink, Outlet } from "react-router";
import { Logo } from "~/components/ui";
import { SITE } from "~/lib/site";

export default function PublicLayout() {
  return (
    <div className="min-h-dvh bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.10),transparent_55%)]">
      <header className="safe-top sticky top-0 z-30 border-b border-ink-800/80 bg-ink-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Logo />
          <nav className="flex items-center gap-1 text-sm">
            <NavLink to="/tools" className="btn-quiet">Free Tools</NavLink>
            <NavLink to="/guides" className="btn-quiet hidden sm:inline-flex">Guides</NavLink>
            <NavLink to="/pricing" className="btn-quiet">Pricing</NavLink>
            <NavLink to="/help" className="btn-quiet hidden md:inline-flex">Help</NavLink>
            <Link to="/app" className="btn-primary py-2">Open app</Link>
          </nav>
        </div>
      </header>
      <Outlet />
      <footer className="mt-20 border-t border-ink-800">
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 text-sm text-ink-400 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <Logo />
            <p className="mt-3 max-w-sm">{SITE.tagline}. Hindi & English. Built on Natyashastra, pranayama and modern voice science.</p>
          </div>
          <div className="flex flex-col gap-2">
            <Link to="/tools">Free Voice Tools</Link>
            <Link to="/guides">Hindi &amp; English Guides</Link>
            <Link to="/pricing">Pricing (INR &amp; USD)</Link>
            <Link to="/help">Help &amp; FAQ</Link>
            <Link to="/about">About</Link>
          </div>
          <div className="flex flex-col gap-2">
            <Link to="/contact">Contact us</Link>
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms of service</Link>
            <Link to="/refund-policy">Refund & cancellation</Link>
          </div>
        </div>
        <p className="pb-8 text-center text-xs text-ink-600">© {new Date().getFullYear()} {SITE.name}</p>
      </footer>
    </div>
  );
}
