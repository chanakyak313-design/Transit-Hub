import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import type { ArrivalItem } from "../../types";
import { formatDistance, formatEtaMinutes, formatTime } from "../../utils/formatters";
import { RouteBadge } from "../ui/Badge";
import { cn } from "../../utils/cn";

interface ArrivalRowProps {
  arrival: ArrivalItem;
}

export function ArrivalRow({ arrival }: ArrivalRowProps) {
  const eta = formatEtaMinutes(arrival.eta_minutes);
  const progressPct = Math.max(8, Math.min(95, 100 - arrival.eta_minutes * 4));

  return (
    <Link
      to={`/routes/${arrival.route_id}`}
      className="group block rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-slate-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:border-slate-700"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <RouteBadge number={arrival.route_number} color={arrival.route_color} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-semibold text-slate-900 group-hover:underline dark:text-slate-100">
                To {arrival.destination}
              </p>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                LIVE
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {arrival.plate_number} · {formatDistance(arrival.distance_m)} ·{" "}
              {Math.round(arrival.speed_kmh)} km/h
            </p>
          </div>
        </div>

        <div className="shrink-0 text-right" aria-live="polite">
          <AnimatePresence mode="popLayout">
            <motion.span
              key={eta.label}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.2 }}
              className={cn(
                "tabular-nums block text-xl font-bold tracking-tight",
                eta.isDue
                  ? "text-emerald-600 dark:text-emerald-400"
                  : eta.isDelayed
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-slate-900 dark:text-slate-100"
              )}
            >
              {eta.label}
            </motion.span>
          </AnimatePresence>
          <span className="tabular-nums text-[11px] text-slate-400">
            {formatTime(arrival.estimated_arrival)}
          </span>
        </div>
      </div>

      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${progressPct}%`,
            backgroundColor: arrival.route_color,
          }}
        />
      </div>
    </Link>
  );
}
