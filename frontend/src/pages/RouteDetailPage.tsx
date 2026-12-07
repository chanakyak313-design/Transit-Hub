import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BusFront } from "lucide-react";
import { api } from "../api/client";
import { TransitMap } from "../components/map/TransitMap";
import { CodeChip, RouteBadge } from "../components/ui/Badge";
import { ErrorState } from "../components/ui/ErrorState";
import { Skeleton } from "../components/ui/Skeleton";
import { useBusWebSocket } from "../hooks/useBusWebSocket";

export function RouteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { buses } = useBusWebSocket();

  const routeQuery = useQuery({
    queryKey: ["routes", id],
    queryFn: () => api.routes.get(id!),
    enabled: Boolean(id),
  });

  if (routeQuery.isLoading) {
    return (
      <div className="h-full overflow-y-auto p-4 sm:p-8">
        <div className="mx-auto max-w-5xl space-y-4">
          <Skeleton className="h-28 w-full rounded-[20px]" />
          <Skeleton className="h-80 w-full rounded-[20px]" />
        </div>
      </div>
    );
  }

  if (routeQuery.isError || !routeQuery.data) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <ErrorState
          title="Route not found"
          message="Could not load details for this route."
          onRetry={() => routeQuery.refetch()}
        />
      </div>
    );
  }

  const route = routeQuery.data;
  const routeBuses = buses.filter((b) => b.route_id === route.id);
  const centerStop = route.stops[Math.floor(route.stops.length / 2)] ?? route.stops[0];

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {/* Header */}
        <header className="rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <RouteBadge number={route.number} color={route.color} size="md" />
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {route.stops.length} Stops · {routeBuses.length} Active Buses
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {route.name}
              </h1>
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-5">
          {/* Vertical Stop Timeline with Live Bus Indicators */}
          <section className="rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-6 lg:col-span-2">
            <h2 className="mb-5 text-base font-semibold text-slate-900 dark:text-slate-100">
              Route Timeline
            </h2>

            <ol className="relative space-y-6 border-l-2 pl-6" style={{ borderColor: route.color }}>
              {route.stops.map((stop, idx) => {
                const busesOnSegment = routeBuses.filter(
                  (b) => b.current_segment_idx === idx
                );
                return (
                  <li key={stop.stop_id} className="relative">
                    <span
                      className="absolute -left-[31px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white shadow-sm dark:border-slate-900"
                      style={{ backgroundColor: route.color }}
                    />
                    <Link
                      to={`/stops/${stop.stop_id}`}
                      className="group block rounded-xl p-1.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                          {stop.name}
                        </span>
                        <CodeChip>{stop.code}</CodeChip>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Stop #{idx + 1}
                      </p>
                    </Link>

                    {/* Live bus indicator moving between stops */}
                    {busesOnSegment.map((bus) => (
                      <div
                        key={bus.id}
                        className="mt-2 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        <BusFront className="h-3.5 w-3.5 animate-pulse" />
                        <span>
                          {bus.plate_number} · {Math.round(bus.speed_kmh)} km/h
                        </span>
                      </div>
                    ))}
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Route Map */}
          <section className="overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface)] shadow-sm lg:col-span-3">
            <div className="h-[420px] w-full lg:h-full lg:min-h-[480px]">
              <TransitMap
                center={
                  centerStop ? [centerStop.lat, centerStop.lng] : [17.4239, 78.4483]
                }
                zoom={12}
                stops={route.stops.map((s) => ({
                  id: s.stop_id,
                  name: s.name,
                  code: s.code,
                  lat: s.lat,
                  lng: s.lng,
                  address: s.address,
                  created_at: "",
                }))}
                buses={routeBuses}
                routes={[route]}
                focusedRouteId={route.id}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
