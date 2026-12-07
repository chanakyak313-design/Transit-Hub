import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Crosshair, LocateFixed, Minus, Navigation, Plus, Radio, X } from "lucide-react";
import { api } from "../api/client";
import { ThemeToggle } from "../components/layout/ThemeToggle";
import { TransitMap } from "../components/map/TransitMap";
import { BottomSheet } from "../components/stops/BottomSheet";
import { SearchBar } from "../components/stops/SearchBar";
import { StopCard } from "../components/stops/StopCard";
import { RouteBadge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { StopCardSkeleton } from "../components/ui/Skeleton";
import { useBusWebSocket } from "../hooks/useBusWebSocket";
import { useDebounce } from "../hooks/useDebounce";
import { useFavorites } from "../hooks/useFavorites";
import { HYDERABAD_CENTER, useGeolocation } from "../hooks/useGeolocation";
import type { Bus, RouteDetail, StopSummary } from "../types";
import { cn } from "../utils/cn";
import { findTripItineraries } from "../utils/tripPlanner";

export function HomePage() {
  const navigate = useNavigate();
  const { position, locate, locating } = useGeolocation();
  const { buses, isLiveWs } = useBusWebSocket();
  const { favoriteIds, toggleFavorite } = useFavorites();

  const [searchText, setSearchText] = useState("");
  const debouncedQuery = useDebounce(searchText, 250);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [destinationStopId, setDestinationStopId] = useState<string>("");
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [followBus, setFollowBus] = useState(false);
  const [focusedRouteId, setFocusedRouteId] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([
    HYDERABAD_CENTER.lat,
    HYDERABAD_CENTER.lng,
  ]);
  const [mapZoom, setMapZoom] = useState<number>(12);

  const nearbyQuery = useQuery({
    queryKey: ["stops", "nearby", position.lat, position.lng],
    queryFn: () => api.stops.nearby(position.lat, position.lng, 45000),
    refetchInterval: 10000,
  });

  const routesListQuery = useQuery({
    queryKey: ["routes"],
    queryFn: () => api.routes.list(),
    staleTime: 60000,
  });

  const routeDetailQueries = useQueries({
    queries: (routesListQuery.data ?? []).map((r) => ({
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

  const searchResultsQuery = useQuery({
    queryKey: ["stops", "search", debouncedQuery],
    queryFn: () => api.stops.search(debouncedQuery),
    enabled: debouncedQuery.trim().length > 0,
  });

  const visibleStops = useMemo(() => {
    const nearby = nearbyQuery.data ?? [];
    if (!debouncedQuery.trim()) return nearby;
    const matchedIds = new Set((searchResultsQuery.data ?? []).map((s) => s.id));
    return nearby.filter((s) => matchedIds.has(s.id));
  }, [nearbyQuery.data, debouncedQuery, searchResultsQuery.data]);

  const boardingRecommendation = useMemo(() => {
    if (!destinationStopId || !nearbyQuery.data?.length || !routeDetails.length) {
      return null;
    }
    // Check nearest stops in order for a direct RTC route first, then 1-transfer
    for (const stop of nearbyQuery.data) {
      if (stop.id === destinationStopId) continue;
      const trips = findTripItineraries(stop.id, destinationStopId, routeDetails, buses);
      const direct = trips.find((t) => t.type === "direct");
      if (direct) {
        return { stop, itinerary: direct };
      }
    }
    for (const stop of nearbyQuery.data) {
      if (stop.id === destinationStopId) continue;
      const trips = findTripItineraries(stop.id, destinationStopId, routeDetails, buses);
      if (trips.length > 0) {
        return { stop, itinerary: trips[0] };
      }
    }
    return null;
  }, [destinationStopId, nearbyQuery.data, routeDetails, buses]);

  const walkingTargetStop = useMemo(() => {
    const nearby = nearbyQuery.data ?? [];
    if (selectedStopId) {
      return nearby.find((s) => s.id === selectedStopId) ?? null;
    }
    if (boardingRecommendation) {
      return boardingRecommendation.stop;
    }
    return nearby[0] ?? null;
  }, [nearbyQuery.data, selectedStopId, boardingRecommendation]);

  const visibleBuses = useMemo(() => {
    if (!focusedRouteId) return buses;
    return buses.filter((b) => b.route_id === focusedRouteId);
  }, [buses, focusedRouteId]);

  const activeBus = useMemo(
    () => buses.find((b) => b.id === selectedBusId) ?? null,
    [buses, selectedBusId]
  );

  useEffect(() => {
    if (followBus && activeBus) {
      setMapCenter([activeBus.lat, activeBus.lng]);
    }
  }, [followBus, activeBus?.lat, activeBus?.lng]);

  const handleSelectBus = (bus: Bus) => {
    setSelectedBusId(bus.id);
    setFollowBus(true);
    setMapCenter([bus.lat, bus.lng]);
    setMapZoom(14);
  };

  const handleSelectStop = (stop: StopSummary) => {
    setFollowBus(false);
    setSelectedStopId(stop.id);
    setMapCenter([stop.lat, stop.lng]);
    setMapZoom(14);
  };

  const handleLocateMe = () => {
    locate();
    setMapCenter([position.lat, position.lng]);
    setMapZoom(13);
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Full-screen Map */}
      <TransitMap
        center={mapCenter}
        zoom={mapZoom}
        userLocation={{
          lat: position.lat,
          lng: position.lng,
          accuracy: position.accuracy,
        }}
        stops={nearbyQuery.data ?? []}
        selectedStopId={selectedStopId ?? boardingRecommendation?.stop.id ?? null}
        onSelectStop={handleSelectStop}
        walkingTargetStop={walkingTargetStop}
        buses={visibleBuses}
        onSelectBus={handleSelectBus}
        routes={routeDetails}
        focusedRouteId={focusedRouteId}
      />

      {/* Top Floating Search & Route Filter Pills */}
      <div className="pointer-events-none absolute left-4 right-4 top-4 z-30 flex flex-col gap-2.5 lg:left-4 lg:right-auto lg:w-[390px]">
        <div className="pointer-events-auto flex items-center gap-2">
          <SearchBar
            value={searchText}
            onChange={setSearchText}
            className="flex-1"
          />
          <div className="lg:hidden">
            <ThemeToggle />
          </div>
        </div>

        {/* Route filter pills */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFocusedRouteId(null)}
            className={cn(
              "inline-flex min-h-[34px] shrink-0 items-center rounded-lg px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600",
              !focusedRouteId
                ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
                : "glass-panel text-slate-700 dark:text-slate-200"
            )}
          >
            All Routes
          </button>
          {(routesListQuery.data ?? []).map((route) => {
            const active = focusedRouteId === route.id;
            return (
              <button
                key={route.id}
                type="button"
                onClick={() =>
                  setFocusedRouteId((prev) => (prev === route.id ? null : route.id))
                }
                onDoubleClick={() => navigate(`/routes/${route.id}`)}
                className={cn(
                  "glass-panel inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600",
                  active
                    ? "text-white border-transparent shadow-sm"
                    : "text-slate-700 dark:text-slate-200"
                )}
                style={active ? { backgroundColor: route.color } : undefined}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? "#ffffff" : route.color }}
                />
                {route.number}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top-right Live Status, Locate Me & Zoom Controls */}
      <div className="absolute right-4 top-32 z-20 flex flex-col items-end gap-2 lg:top-4">
        <div
          className="glass-panel inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-md dark:shadow-glass-dark"
          aria-live="polite"
        >
          <span className="relative flex h-2.5 w-2.5">
            {isLiveWs && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            )}
            <Radio
              className={cn(
                "relative h-2.5 w-2.5",
                isLiveWs ? "text-emerald-500" : "text-amber-500"
              )}
            />
          </span>
          <span className="tabular-nums">
            {isLiveWs ? `${buses.length} RTC Buses Live` : "Syncing"}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLocateMe}
          aria-label="Center map on my location"
          className="glass-panel inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-800 shadow-md transition hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-100 dark:shadow-glass-dark"
        >
          <LocateFixed className={cn("h-5 w-5", locating && "animate-spin")} />
        </button>

        <div className="glass-panel hidden flex-col overflow-hidden rounded-full shadow-md dark:shadow-glass-dark sm:flex">
          <button
            type="button"
            onClick={() => setMapZoom((z) => Math.min(18, z + 1))}
            aria-label="Zoom in map"
            className="inline-flex h-10 w-10 items-center justify-center border-b border-[var(--border)] text-slate-700 transition hover:bg-slate-200/50 dark:text-slate-200 dark:hover:bg-slate-700/50"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMapZoom((z) => Math.max(10, z - 1))}
            aria-label="Zoom out map"
            className="inline-flex h-10 w-10 items-center justify-center text-slate-700 transition hover:bg-slate-200/50 dark:text-slate-200 dark:hover:bg-slate-700/50"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Floating Live Bus Telemetry Card (when a bus is clicked) */}
      <AnimatePresence>
        {activeBus && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="glass-panel absolute bottom-24 right-4 z-30 w-72 rounded-2xl p-4 shadow-lg dark:shadow-glass-dark lg:bottom-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <RouteBadge
                  number={activeBus.route_number}
                  color={activeBus.route_color}
                  size="md"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {activeBus.plate_number}
                  </p>
                  <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {Math.round(activeBus.speed_kmh)} km/h · Live
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedBusId(null);
                  setFollowBus(false);
                }}
                aria-label="Close bus tracker"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFollowBus((prev) => !prev)}
                className={cn(
                  "inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition",
                  followBus
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "border border-[var(--border)] bg-[var(--surface)] text-slate-700 dark:text-slate-200"
                )}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {followBus ? "Following" : "Follow Bus"}
              </button>
              <Link
                to={`/routes/${activeBus.route_id}`}
                className="inline-flex min-h-[36px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Route →
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Sheet (Mobile) / Side Panel (Desktop) */}
      <BottomSheet
        title="Nearby Bus Stops"
        subtitle={
          position.isFallback
            ? "Walk to a nearby stop to board TSRTC / TGSRTC buses"
            : "Sorted by walking distance from you"
        }
      >
        {/* Where are you going? Destination Boarding Helper */}
        {(nearbyQuery.data?.length ?? 0) > 0 && (
          <div className="bg-[var(--surface-subtle)]/70 px-5 py-3">
            <label
              htmlFor="home-destination"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              Where are you going?
            </label>
            <select
              id="home-destination"
              value={destinationStopId}
              onChange={(e) => {
                const nextDest = e.target.value;
                setDestinationStopId(nextDest);
                setSelectedStopId(null);
              }}
              className="min-h-[38px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:text-slate-100"
            >
              <option value="">Show all nearby boarding stops</option>
              {(nearbyQuery.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  To {s.name} ({s.code})
                </option>
              ))}
            </select>

            <AnimatePresence>
              {boardingRecommendation && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="mt-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Best Nearby Boarding Stop
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Walk {boardingRecommendation.stop.walking_minutes} min to{" "}
                    {boardingRecommendation.stop.name}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <span>Board RTC</span>
                    {boardingRecommendation.itinerary.type === "direct" ? (
                      <>
                        <RouteBadge
                          number={boardingRecommendation.itinerary.route.number}
                          color={boardingRecommendation.itinerary.route.color}
                        />
                        <span>
                          ({boardingRecommendation.itinerary.stopCount} stops · ~
                          {boardingRecommendation.itinerary.estimatedMinutes} min)
                        </span>
                      </>
                    ) : (
                      <>
                        <RouteBadge
                          number={boardingRecommendation.itinerary.firstRoute.number}
                          color={boardingRecommendation.itinerary.firstRoute.color}
                        />
                        <span>
                          → {boardingRecommendation.itinerary.transferStopName} →
                        </span>
                        <RouteBadge
                          number={boardingRecommendation.itinerary.secondRoute.number}
                          color={boardingRecommendation.itinerary.secondRoute.color}
                        />
                      </>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${boardingRecommendation.stop.lat},${boardingRecommendation.stop.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
                    >
                      <Navigation className="h-3 w-3" />
                      Walk to Stop
                    </a>
                    <Link
                      to={`/stops/${boardingRecommendation.stop.id}`}
                      className="inline-flex min-h-[32px] items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Live ETAs →
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {nearbyQuery.isLoading ? (
          <div className="space-y-3 p-4">
            <StopCardSkeleton />
            <StopCardSkeleton />
            <StopCardSkeleton />
          </div>
        ) : nearbyQuery.isError ? (
          <div className="p-4">
            <ErrorState
              message="Could not fetch nearby bus stops."
              onRetry={() => nearbyQuery.refetch()}
            />
          </div>
        ) : visibleStops.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No matching stops"
              description="Try clearing your search filter or exploring all Hyderabad stops."
              action={
                searchText ? (
                  <button
                    type="button"
                    onClick={() => setSearchText("")}
                    className="min-h-[44px] rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white dark:bg-white dark:text-slate-900"
                  >
                    Clear search
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          visibleStops.map((stop, index) => (
            <StopCard
              key={stop.id}
              stop={stop}
              isNearest={index === 0 && !debouncedQuery.trim()}
              isSelected={
                (selectedStopId ?? boardingRecommendation?.stop.id) === stop.id
              }
              isFavorite={favoriteIds.has(stop.id)}
              onSelect={() => handleSelectStop(stop)}
              onToggleFavorite={() => toggleFavorite(stop.id)}
            />
          ))
        )}
      </BottomSheet>
    </div>
  );
}
