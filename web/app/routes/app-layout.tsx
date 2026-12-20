import { NavLink, Outlet } from "react-router";
import { IconBook, IconChart, IconHome, IconList, IconUser } from "~/components/icons";
import { Logo } from "~/components/ui";
import { useAuth } from "~/lib/auth";

const TABS = [
  { to: "/app", label: "Today", Icon: IconHome },
  { to: "/routines", label: "Routines", Icon: IconList },
  { to: "/progress", label: "Progress", Icon: IconChart },
  { to: "/vocab", label: "My bank", Icon: IconBook },
  { to: "/account", label: "Account", Icon: IconUser },
];

export function meta() {
  return [{ name: "robots", content: "noindex" }];
}

export default function AppLayout() {
  const hydrated = useAuth((s) => s.hydrated);
  const user = useAuth((s) => s.user);
  const syncing = useAuth((s) => s.syncing);

  return (
    <div className="mx-auto min-h-dvh max-w-lg pb-24">
      <header className="safe-top sticky top-0 z-30 border-b border-ink-800/70 bg-ink-950/85 backdrop-blur">
        <div className="flex items-center justify-between px-4 py-3">
          <Logo to="/app" />
          <div className="flex items-center gap-2 text-xs text-ink-400">
            {syncing && <span className="animate-pulse">Syncing…</span>}
            {user?.user_metadata?.avatar_url ? (
              <img src={user.user_metadata.avatar_url} alt="" className="h-7 w-7 rounded-full" referrerPolicy="no-referrer" />
            ) : null}
          </div>
        </div>
      </header>

      <main className="px-4 pt-4">
        {hydrated ? (
          <Outlet />
        ) : (
          <div className="grid h-64 place-items-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-ink-600 border-t-saffron-500" />
          </div>
        )}
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-ink-800 bg-ink-950/95 backdrop-blur">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? "text-saffron-400" : "text-ink-400"}`
              }
            >
              <Icon width={22} height={22} />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
