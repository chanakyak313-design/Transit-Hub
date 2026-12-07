import { Link } from "react-router-dom";
import { ChevronRight, Navigation } from "lucide-react";
import type { NearbyStopItem } from "../../types";
import { formatDistance, formatEtaMinutes } from "../../utils/formatters";
import { CodeChip, RouteBadge } from "../ui/Badge";
import { FavoriteButton } from "../ui/FavoriteButton";
import { cn } from "../../utils/cn";

interface StopCardProps {
  stop: NearbyStopItem;
  isSelected?: boolean;
  isNearest?: boolean;
  isFavorite?: boolean;
  onSelect?: () => void;
  onToggleFavorite?: () => void;
}

export function StopCard({
  stop,
  isSelected = false,
  isNearest = false,
  isFavorite = false,
  onSelect,
  onToggleFavorite,
}: StopCardProps) {
  return (
    <div
      onClick={onSelect}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={
        onSelect
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect();
              }
            }
          : undefined
      }
      className={cn(
        "group relative px-5 py-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600",
        isSelected
          ? "bg-blue-50/70 dark:bg-blue-950/30"
          : "hover:bg-slate-50/80 dark:hover:bg-slate-800/35"
      )}
    >
      {isSelected && (
        <span
          aria-hidden="true"
          className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-blue-600"
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              to={`/stops/${stop.id}`}
              onClick={(e) => e.stopPropagation()}
              className="truncate text-[15px] font-semibold text-slate-900 hover:underline dark:text-slate-100"
            >
              {stop.name}
            </Link>
            <CodeChip>{stop.code}</CodeChip>
            {isNearest && (
              <span className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                Nearest
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {stop.walking_minutes} min walk · {formatDistance(stop.distance_m)}
          </p>
        </div>

        <div className="flex items-center gap-0.5">
          <a
            href={`https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${stop.lat},${stop.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Walk to ${stop.name}`}
            title={`Walk ${stop.walking_minutes} min to ${stop.name}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
          >
            <Navigation className="h-4 w-4" />
          </a>
          {onToggleFavorite && (
            <FavoriteButton
              isFavorite={isFavorite}
              onToggle={onToggleFavorite}
              stopName={stop.name}
              className="h-9 w-9 border-transparent bg-transparent dark:bg-transparent"
            />
          )}
          <Link
            to={`/stops/${stop.id}`}
            onClick={(e) => e.stopPropagation()}
            aria-label={`View RTC arrivals for ${stop.name}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-700/70 dark:hover:text-slate-100"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* RTC Departure board chips */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {stop.next_arrivals.length > 0 ? (
          stop.next_arrivals.slice(0, 2).map((arrival, idx) => {
            const eta = formatEtaMinutes(arrival.eta_minutes);
            return (
              <div
                key={arrival.bus_id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs shadow-2xs"
              >
                <RouteBadge number={arrival.route_number} color={arrival.route_color} />
                <span
                  className={cn(
                    "tabular-nums font-semibold",
                    idx === 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-700 dark:text-slate-200"
                  )}
                >
                  {eta.label}
                </span>
              </div>
            );
          })
        ) : (
          <span className="text-xs text-slate-400">
            RTC Routes: {stop.routes.map((r) => r.number).join(", ") || "—"}
          </span>
        )}
      </div>
    </div>
  );
}
