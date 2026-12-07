import { Link } from "react-router-dom";
import { Heart, LogOut, Mail, ShieldCheck, User as UserIcon } from "lucide-react";
import { ThemeToggle } from "../components/layout/ThemeToggle";
import { useAuth } from "../context/AuthContext";

export function ProfilePage() {
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Profile & Preferences
          </h1>
          <ThemeToggle />
        </div>

        {isAuthenticated && user ? (
          <div className="space-y-4">
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-2xl font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                    {user.name}
                  </h2>
                  <p className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                    <Mail className="h-4 w-4" />
                    {user.email}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3 border-t border-[var(--border)] pt-5">
                <Link
                  to="/favorites"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-indigo-500/10 px-5 text-sm font-semibold text-indigo-600 hover:bg-indigo-500/15 dark:text-indigo-300"
                >
                  <Heart className="h-4 w-4" />
                  Manage Favorites
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-5 text-sm font-semibold text-rose-600 hover:bg-rose-500/15 dark:text-rose-300"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <UserIcon className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Sign in to TransitHub
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              Save your regular Hyderabad bus stops and sync favorites across sessions.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-6 text-sm font-semibold text-white shadow-sm"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Create account
              </Link>
            </div>
            <p className="mt-6 inline-flex items-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              JWT-secured session with automatic silent refresh
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
