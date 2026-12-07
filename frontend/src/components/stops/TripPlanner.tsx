import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownUp, ArrowRight, BusFront, Clock, Repeat } from "lucide-react";
import type { Bus, RouteDetail, StopSummary } from "../../types";
import { findTripItineraries } from "../../utils/tripPlanner";
import { RouteBadge } from "../ui/Badge";
import { EmptyState } from "../ui/EmptyState";

interface TripPlannerProps {
  stops: StopSummary[];
  routes: RouteDetail[];
  buses: Bus[];
}

export function TripPlanner({ stops, routes, buses }: TripPlannerProps) {
  const defaultFrom =
    stops.find((s) => s.code === "AMP-02")?.id ?? stops[0]?.id ?? "";
  const defaultTo =
    stops.find((s) => s.code === "SHM-25")?.id ??
    stops.find((s) => s.code === "HTC-03")?.id ??
    stops[1]?.id ??
    "";

  const [fromId, setFromId] = useState(defaultFrom);
  const [toId, setToId] = useState(defaultTo);

  const itineraries = useMemo(
    () => findTripItineraries(fromId, toId, routes, buses),
    [fromId, toId, routes, buses]
  );

  const handleSwap = () => {
    setFromId(toId);
    setToId(fromId);
  };

  return (
    <div className="space-y-5">
      {/* Origin / Destination Picker */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex flex-1 flex-col gap-3">
            <div>
              <label
                htmlFor="trip-from"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                From
              </label>
              <select
                id="trip-from"
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:text-slate-100"
              >
                {stops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="trip-to"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                To
              </label>
              <select
                id="trip-to"
                value={toId}
                onChange={(e) => setToId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:text-slate-100"
              >
                {stops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            aria-label="Swap origin and destination"
            className="mt-5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] text-slate-700 transition hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowDownUp className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Results */}
      {fromId === toId ? (
        <EmptyState
          title="Select two different stops"
          description="Choose a different destination stop to see direct and transfer bus options."
        />
      ) : itineraries.length === 0 ? (
        <EmptyState
          title="No route found"
          description="Try swapping origin and destination or selecting a nearby hub stop."
        />
      ) : (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Suggested Connections ({itineraries.length})
          </h3>

          {itineraries.map((item, idx) =>
            item.type === "direct" ? (
              <Link
                key={`${item.route.id}-${idx}`}
                to={`/routes/${item.route.id}`}
                className="block rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-slate-300 hover:shadow-sm dark:hover:border-slate-700"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <RouteBadge
                      number={item.route.number}
                      color={item.route.color}
                      size="md"
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Direct · {item.route.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.stopCount} stops away
                        {item.nextBus
                          ? ` · Bus ${item.nextBus.plate_number} active`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="tabular-nums inline-flex items-center gap-1 text-base font-bold text-emerald-600 dark:text-emerald-400">
                      <Clock className="h-3.5 w-3.5" />
                      ~{item.estimatedMinutes} min
                    </span>
                  </div>
                </div>
              </Link>
            ) : (
              <div
                key={`${item.firstRoute.id}-${item.secondRoute.id}-${idx}`}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <RouteBadge
                      number={item.firstRoute.number}
                      color={item.firstRoute.color}
                    />
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                      <Repeat className="h-3 w-3" />
                      Change at {item.transferStopName}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <RouteBadge
                      number={item.secondRoute.number}
                      color={item.secondRoute.color}
                    />
                  </div>
                  <span className="tabular-nums shrink-0 text-sm font-bold text-slate-900 dark:text-slate-100">
                    ~{item.estimatedMinutes} min
                  </span>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <BusFront className="h-3.5 w-3.5" />
                  {item.firstLegStops} stops on {item.firstRoute.number}, then{" "}
                  {item.secondLegStops} stops on {item.secondRoute.number}
                </p>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
