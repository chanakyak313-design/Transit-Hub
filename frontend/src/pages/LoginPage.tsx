import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BusFront, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../api/client";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo =
    (location.state as { from?: string } | null)?.from || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 1) {
      setError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      toast.success("Welcome back to TransitHub");
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Unable to sign in. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid h-full overflow-y-auto lg:grid-cols-2">
      {/* Left Architectural Transit Panel */}
      <div className="hidden flex-col justify-between bg-[#0f141c] p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-950">
            <BusFront className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">TransitHub</span>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-4xl font-bold leading-[1.15] tracking-tight">
            Hyderabad transit, live to the second.
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Real-time bus locations and route-aware ETAs across Secunderabad,
            Ameerpet, Hitech City, and Charminar.
          </p>

          <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono">AMP-02 · AMEERPET</span>
              <span className="text-emerald-400">● LIVE</span>
            </div>
            <div className="flex items-center justify-between py-1 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <span className="rounded bg-[#6366F1] px-2 py-0.5 text-[11px] font-bold">10H</span>
                To Gachibowli
              </span>
              <span className="tabular-nums font-bold text-emerald-400">4 min</span>
            </div>
            <div className="flex items-center justify-between py-1 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <span className="rounded bg-[#F59E0B] px-2 py-0.5 text-[11px] font-bold">218D</span>
                To Charminar
              </span>
              <span className="tabular-nums font-bold text-slate-200">11 min</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Hyderabad Bus Network · OpenStreetMap & PostGIS
        </p>
      </div>

      {/* Right Glass Form Card */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="glass-panel w-full max-w-md rounded-[24px] p-8 shadow-glass dark:shadow-glass-dark">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Sign in
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Access your saved Hyderabad bus stops and preferences.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-300"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 pr-11 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign in
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
            New to TransitHub?{" "}
            <Link
              to="/register"
              className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
