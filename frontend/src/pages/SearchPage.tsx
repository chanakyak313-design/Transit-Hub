import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, MapPin, Navigation, Route as RouteIcon } from "lucide-react";
import { api } from "../api/client";
import { SearchBar } from "../components/stops/SearchBar";
import { TripPlanner } from "../components/stops/TripPlanner";
import { CodeChip } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { StopCardSkeleton } from "../components/ui/Skeleton";
import { useBusWebSocket } from "../hooks/useBusWebSocket";
import { useDebounce } from "../hooks/useDebounce";
import type { RouteDetail } from "../types";
import { cn } from "../utils/cn";

export function SearchPage() {
  const [mode, setMode] = useState<"stops" | "trip">("stops");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 250);
  const { buses } = useBusWebSocket();

  const searchQuery = useQuery({
    queryKey: ["stops", "search", debouncedQuery],
    queryFn: () => api.stops.search(debouncedQuery),
    enabled: debouncedQuery.trim().length > 0,
  });

  const allStopsQuery = useQuery({
    queryKey: ["stops", "all"],
    queryFn: () => api.stops.list(1, 50),
    staleTime: 60000,
  });

  const routesQuery = useQuery({
    queryKey: ["routes"],
    queryFn: () => api.routes.list(),
    staleTime: 60000,
  });

  const routeDetailQueries = useQueries({
    queries: (routesQuery.data ?? []).map((r) => ({
      queryKey: ["routes", r.id],
      queryFn: () => api.routes.get(r.id),
      staleTime: 60000,
    })),
  });

  const routeDetails = useMemo(
    () =>
      routeDetailQueries
        .map((q) => q.data)
        .filter((d): d is RouteDetail => Boolean(d)),
    [routeDetailQueries]
  );

  const hasQuery = debouncedQuery.trim().length > 0;
  const stopsToDisplay = hasQuery
    ? searchQuery.data ?? []
    : allStopsQuery.data?.items ?? [];

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {mode === "stops" ? "Hyderabad Transit Directory" : "Plan a Trip"}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {mode === "stops"
                ? "Search all 26 stops across Hyderabad or browse active bus routes."
                : "Find direct buses or 1-transfer connections between any two stops."}
            </p>
          </div>

          {/* Segmented Mode Switch */}
          <div
            role="tablist"
            aria-label="Search mode"
            className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "stops"}
              onClick={() => setMode("stops")}
              className={cn(
                "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition",
                mode === "stops"
                  ? "bg-[var(--surface)] text-slate-900 shadow-xs dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              )}
            >
              <MapPin className="h-3.5 w-3.5" />
              Stops & Routes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "trip"}
              onClick={() => setMode("trip")}
              className={cn(
                "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition",
                mode === "trip"
                  ? "bg-[var(--surface)] text-slate-900 shadow-xs dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              )}
            >
              <Navigation className="h-3.5 w-3.5" />
              Plan a Trip
            </button>
          </div>
        </div>

        {mode === "trip" ? (
          <TripPlanner
            stops={allStopsQuery.data?.items ?? []}
            routes={routeDetails}
            buses={buses}
          />
        ) : (
          <>
            <SearchBar value={query} onChange={setQuery} autoFocus />

            {/* Routes quick strip */}
            {!hasQuery && routesQuery.data && (
              <section aria-label="Hyderabad bus routes" className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Active Routes ({routesQuery.data.length})
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {routesQuery.data.map((route) => (
                    <Link
                      key={route.id}
                      to={`/routes/${route.id}`}
                      className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 transition hover:border-slate-300 hover:shadow-sm dark:hover:border-slate-700"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="flex h-9 min-w-[44px] shrink-0 items-center justify-center rounded-lg px-2 text-xs font-bold text-white"
                          style={{ backgroundColor: route.color }}
                        >
                          {route.number}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {route.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {route.stop_count} stops
                          </p>
                        </div>
                      </div>
                      <RouteIcon className="h-4 w-4 shrink-0 text-slate-400" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Stops list */}
            <section aria-label="Stop results" className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {hasQuery
                  ? `Results for "${debouncedQuery}"`
                  : `All Hyderabad Stops (${stopsToDisplay.length})`}
              </h2>

              {searchQuery.isLoading || (!hasQuery && allStopsQuery.isLoading) ? (
                <div className="space-y-3">
                  <StopCardSkeleton />
                  <StopCardSkeleton />
                  <StopCardSkeleton />
                </div>
              ) : searchQuery.isError ? (
                <ErrorState
                  message="Search failed. Please try again."
                  onRetry={() => searchQuery.refetch()}
                />
              ) : stopsToDisplay.length === 0 ? (
                <EmptyState
                  title="No stops found"
                  description={`No bus stops matched "${debouncedQuery}". Try searching for Shamshabad, Ameerpet, Hitech City, or SEC-01.`}
                />
              ) : (
                <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                  {stopsToDisplay.map((stop, idx) => (
                    <motion.div
                      key={stop.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(idx * 0.02, 0.25), duration: 0.18 }}
                    >
                      <Link
                        to={`/stops/${stop.id}`}
                        className="flex min-h-[64px] items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-slate-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 dark:hover:bg-slate-800/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-subtle)] text-slate-700 dark:text-slate-200">
                            <MapPin className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {stop.name}
                              </span>
                              <CodeChip>{stop.code}</CodeChip>
                            </div>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {stop.address}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </Link>
                    </motion.div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
