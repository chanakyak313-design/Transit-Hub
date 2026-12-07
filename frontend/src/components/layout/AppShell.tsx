import { type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import { Bus, Compass, Heart, Search, User } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { ThemeToggle } from "./ThemeToggle";
import { cn } from "../../utils/cn";

const NAV_ITEMS = [
  { to: "/", label: "Explore", icon: Compass },
  { to: "/search", label: "Search", icon: Search },
  { to: "/favorites", label: "Favorites", icon: Heart },
  { to: "/profile", label: "Profile", icon: User },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop Left Navigation Rail */}
      <aside
        aria-label="Primary navigation"
        className="z-30 hidden w-[72px] flex-col items-center justify-between border-r border-[var(--border)] bg-[var(--surface)] py-5 lg:flex"
      >
        <div className="flex flex-col items-center gap-6">
          <NavLink
            to="/"
            aria-label="TransitHub Home"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm transition hover:scale-105 dark:bg-white dark:text-slate-900"
          >
            <Bus className="h-5 w-5" />
          </NavLink>

          <nav className="flex flex-col items-center gap-1.5">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                aria-label={label}
                className={({ isActive }) =>
                  cn(
                    "relative flex h-12 w-12 flex-col items-center justify-center rounded-xl text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600",
                    isActive
                      ? "text-slate-950 dark:text-white"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        className="absolute inset-0 rounded-xl bg-slate-100 dark:bg-slate-800"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    )}
                    <Icon className="relative z-10 h-[18px] w-[18px]" strokeWidth={isActive ? 2.2 : 1.8} />
                    <span className="relative z-10 mt-1">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-3">
          <ThemeToggle />
          {isAuthenticated && user && (
            <NavLink
              to="/profile"
              aria-label={`Signed in as ${user.name}`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-xs font-semibold text-slate-800 dark:text-slate-100"
              title={user.name}
            >
              {user.name.charAt(0).toUpperCase()}
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="relative flex-1 overflow-hidden pb-16 lg:pb-0">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="glass-panel fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t px-2 lg:hidden"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              cn(
                "relative flex min-h-[44px] min-w-[64px] flex-col items-center justify-center rounded-xl px-3 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600",
                isActive
                  ? "text-slate-950 dark:text-white"
                  : "text-slate-500 dark:text-slate-400"
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    className="absolute top-0.5 h-[3px] w-7 rounded-full bg-slate-900 dark:bg-white"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                <span className="mt-0.5">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
