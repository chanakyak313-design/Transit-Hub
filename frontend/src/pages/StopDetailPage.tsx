import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock, ExternalLink, MapPin, Share2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "../api/client";
import { TransitMap } from "../components/map/TransitMap";
import { ArrivalRow } from "../components/stops/ArrivalRow";
import { CodeChip, RouteBadge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { FavoriteButton } from "../components/ui/FavoriteButton";
import { ArrivalRowSkeleton, Skeleton } from "../components/ui/Skeleton";
import { useBusWebSocket } from "../hooks/useBusWebSocket";
import { useFavorites } from "../hooks/useFavorites";
import { formatEtaMinutes } from "../utils/formatters";

export function StopDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { buses } = useBusWebSocket();
  const { favoriteIds, toggleFavorite } = useFavorites();

  const stopQuery = useQuery({
    queryKey: ["stops", id],
    queryFn: () => api.stops.get(id!),
    enabled: Boolean(id),
  });

  const arrivalsQuery = useQuery({
    queryKey: ["stops", id, "arrivals"],
    queryFn: () => api.stops.arrivals(id!),
    enabled: Boolean(id),
    refetchInterval: 4000,
  });

  if (stopQuery.isLoading) {
    return (
      <div className="h-full overflow-y-auto p-4 sm:p-8">
        <div className="mx-auto max-w-4xl space-y-4">
          <Skeleton className="h-44 w-full rounded-[24px]" />
          <ArrivalRowSkeleton />
          <ArrivalRowSkeleton />
        </div>
      </div>
    );
  }

  if (stopQuery.isError || !stopQuery.data) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <ErrorState
          title="Stop not found"
          message="We could not load details for this bus stop."
          onRetry={() => stopQuery.refetch()}
        />
      </div>
    );
  }

  const stop = stopQuery.data;
  const arrivals = arrivalsQuery.data ?? [];
  const nextArrival = arrivals[0];
  const nextEta = nextArrival ? formatEtaMinutes(nextArrival.eta_minutes) : null;

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Back button */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {/* Architectural Transit Header */}
        <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          {/* Top route color bar */}
          <div className="flex h-1.5 w-full">
            {stop.routes.length > 0 ? (
              stop.routes.map((r) => (
                <div
                  key={r.id}
                  className="h-full flex-1"
                  style={{ backgroundColor: r.color }}
                />
              ))
            ) : (
              <div className="h-full flex-1 bg-slate-900 dark:bg-slate-200" />
            )}
          </div>

          <div className="p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <CodeChip>{stop.code}</CodeChip>
                  {stop.routes.map((r) => (
                    <Link key={r.id} to={`/routes/${r.id}`}>
                      <RouteBadge number={r.number} color={r.color} />
                    </Link>
                  ))}
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
                  {stop.name}
                </h1>
                <p className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                  <MapPin className="h-4 w-4 shrink-0" />
                  {stop.address}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href);
                    toast.success("Stop link copied to clipboard");
                  }}
                  aria-label="Share stop link"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Share2 className="h-4 w-4" />
                </button>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open walking directions in Google Maps"
                  className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Directions
                </a>
                <FavoriteButton
                  isFavorite={favoriteIds.has(stop.id)}
                  onToggle={() => toggleFavorite(stop.id)}
                  stopName={stop.name}
                />
              </div>
            </div>

            {nextArrival && nextEta && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-5 py-4">
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Next Departure
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Route {nextArrival.route_number} · To {nextArrival.destination}
                    </p>
                  </div>
                </div>
                <span className="tabular-nums text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                  {nextEta.label}
                </span>
              </div>
            )}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-5">
          {/* Arrivals Timeline */}
          <section className="space-y-3 lg:col-span-3" aria-label="Upcoming arrivals">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Live Arrivals
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Updates automatically
              </span>
            </div>

            {arrivalsQuery.isLoading ? (
              <div className="space-y-3">
                <ArrivalRowSkeleton />
                <ArrivalRowSkeleton />
              </div>
            ) : arrivals.length === 0 ? (
              <EmptyState
                title="No buses approaching"
                description="All active buses on routes serving this stop have already passed or are starting a new loop."
              />
            ) : (
              <div className="space-y-3">
                {arrivals.map((arrival) => (
                  <ArrivalRow key={arrival.bus_id} arrival={arrival} />
                ))}
              </div>
            )}
          </section>

          {/* Mini Map */}
          <section className="lg:col-span-2" aria-label="Stop location map">
            <div className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)] shadow-sm">
              <div className="h-64 w-full">
                <TransitMap
                  center={[stop.lat, stop.lng]}
                  zoom={14}
                  stops={[stop]}
                  selectedStopId={stop.id}
                  buses={buses}
                />
              </div>
              <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                Coordinates: {stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
