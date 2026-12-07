import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Clock, MapPin, Trash2 } from "lucide-react";
import { CodeChip, RouteBadge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { StopCardSkeleton } from "../components/ui/Skeleton";
import { useFavorites } from "../hooks/useFavorites";
import { formatEtaMinutes } from "../utils/formatters";

export function FavoritesPage() {
  const { favorites, isLoading, isError, refetch, removeFavorite } = useFavorites();

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Favorite Stops
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Quick access to your daily Hyderabad bus stops and their next live arrivals.
          </p>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <StopCardSkeleton />
            <StopCardSkeleton />
          </div>
        ) : isError ? (
          <ErrorState
            message="Could not load your saved stops."
            onRetry={() => refetch()}
          />
        ) : favorites.length === 0 ? (
          <EmptyState
            title="No favorite stops yet"
            description="Tap the heart icon on any bus stop to pin it here for one-tap live ETA checks."
            action={
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-2.5 text-sm font-semibold text-white shadow-sm"
              >
                Explore Nearby Stops
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {favorites.map((fav) => {
              const nextEta = fav.next_arrival
                ? formatEtaMinutes(fav.next_arrival.eta_minutes)
                : null;
              return (
                <motion.div
                  key={fav.id}
                  layout
                  drag="x"
                  dragConstraints={{ left: -120, right: 0 }}
                  dragElastic={0.15}
                  onDragEnd={(_e, info) => {
                    if (info.offset.x < -90) {
                      removeFavorite(fav.stop_id);
                    }
                  }}
                  className="rounded-card border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition hover:border-indigo-500/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <Link to={`/stops/${fav.stop_id}`} className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h2 className="truncate text-base font-semibold text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400">
                          {fav.stop_name}
                        </h2>
                        <CodeChip>{fav.stop_code}</CodeChip>
                      </div>
                      <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500 dark:text-slate-400">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                        {fav.stop_address}
                      </p>
                    </Link>

                    <button
                      type="button"
                      onClick={() => removeFavorite(fav.stop_id)}
                      aria-label={`Remove ${fav.stop_name} from favorites`}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
                    {fav.next_arrival && nextEta ? (
                      <>
                        <div className="flex items-center gap-2">
                          <RouteBadge
                            number={fav.next_arrival.route_number}
                            color={fav.next_arrival.route_color}
                          />
                          <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                            To {fav.next_arrival.destination}
                          </span>
                        </div>
                        <span className="tabular-nums inline-flex items-center gap-1 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          <Clock className="h-3.5 w-3.5" />
                          {nextEta.label}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">
                        No upcoming arrivals right now
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
