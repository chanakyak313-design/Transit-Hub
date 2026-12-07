import { useEffect, useRef } from "react";
import L from "leaflet";
import { useTheme } from "../../context/ThemeContext";
import type { Bus, RouteDetail, StopSummary } from "../../types";

interface TransitMapProps {
  center: [number, number];
  zoom?: number;
  userLocation?: { lat: number; lng: number; accuracy: number } | null;
  stops?: StopSummary[];
  selectedStopId?: string | null;
  onSelectStop?: (stop: StopSummary) => void;
  walkingTargetStop?: StopSummary | null;
  buses?: Bus[];
  onSelectBus?: (bus: Bus) => void;
  routes?: RouteDetail[];
  focusedRouteId?: string | null;
  interactive?: boolean;
  className?: string;
}

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export function TransitMap({
  center,
  zoom = 13,
  userLocation,
  stops = [],
  selectedStopId,
  onSelectStop,
  walkingTargetStop,
  buses = [],
  onSelectBus,
  routes = [],
  focusedRouteId,
  interactive = true,
  className = "h-full w-full",
}: TransitMapProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const stopsLayerRef = useRef<L.LayerGroup | null>(null);
  const walkingLayerRef = useRef<L.LayerGroup | null>(null);
  const busMarkersRef = useRef<
    Map<
      string,
      {
        marker: L.Marker;
        lat: number;
        lng: number;
        animFrame?: number;
      }
    >
  >(new Map());

  // Initialize map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: false,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
    });

    L.tileLayer(TILE_URL, {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    userLayerRef.current = L.layerGroup().addTo(map);
    routesLayerRef.current = L.layerGroup().addTo(map);
    walkingLayerRef.current = L.layerGroup().addTo(map);
    stopsLayerRef.current = L.layerGroup().addTo(map);

    const busMarkersMap = busMarkersRef.current;

    return () => {
      busMarkersMap.forEach((entry) => {
        if (entry.animFrame) cancelAnimationFrame(entry.animFrame);
      });
      busMarkersMap.clear();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly smoothly when center or zoom changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo(center, zoom, { duration: 0.65, easeLinearity: 0.25 });
  }, [center[0], center[1], zoom]);

  // Render user location pulsing dot + accuracy circle
  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!userLocation) return;

    L.circle([userLocation.lat, userLocation.lng], {
      radius: Math.min(userLocation.accuracy, 400),
      color: "#2563EB",
      weight: 1,
      fillColor: "#2563EB",
      fillOpacity: 0.1,
    }).addTo(layer);

    const userIcon = L.divIcon({
      className: "",
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `
        <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
          <span class="user-pulse-ring" style="position:absolute;width:20px;height:20px;border-radius:9999px;background:rgba(37,99,235,0.4);"></span>
          <span style="position:relative;width:13px;height:13px;border-radius:9999px;background:#2563EB;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></span>
        </div>
      `,
    });

    L.marker([userLocation.lat, userLocation.lng], {
      icon: userIcon,
      interactive: false,
    }).addTo(layer);
  }, [userLocation?.lat, userLocation?.lng, userLocation?.accuracy]);

  // Draw dashed walking path from user location to selected/recommended boarding stop
  useEffect(() => {
    const layer = walkingLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!userLocation || !walkingTargetStop) return;

    L.polyline(
      [
        [userLocation.lat, userLocation.lng],
        [walkingTargetStop.lat, walkingTargetStop.lng],
      ],
      {
        color: "#2563EB",
        weight: 3.5,
        opacity: 0.9,
        dashArray: "6 8",
        lineCap: "round",
        className: "animated-walk-line",
      }
    ).addTo(layer);
  }, [
    userLocation?.lat,
    userLocation?.lng,
    walkingTargetStop?.id,
    walkingTargetStop?.lat,
    walkingTargetStop?.lng,
  ]);

  // Render route polylines with glow & animated direction dash
  useEffect(() => {
    const layer = routesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    routes.forEach((route) => {
      if (route.stops.length < 2) return;
      const latlngs: L.LatLngExpression[] = route.stops.map((s) => [s.lat, s.lng]);
      const isDimmed = focusedRouteId && focusedRouteId !== route.id;

      L.polyline(latlngs, {
        color: route.color,
        weight: isDimmed ? 3 : 8,
        opacity: isDimmed ? 0.08 : 0.18,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(layer);

      L.polyline(latlngs, {
        color: route.color,
        weight: isDimmed ? 2 : 3.5,
        opacity: isDimmed ? 0.25 : 0.9,
        dashArray: "10 8",
        lineCap: "round",
        lineJoin: "round",
        className: "animated-route-line",
      }).addTo(layer);
    });
  }, [routes, focusedRouteId]);

  // Render crisp circular stop markers
  useEffect(() => {
    const layer = stopsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const isDark = theme === "dark";
    stops.forEach((stop) => {
      const isSelected = stop.id === selectedStopId;
      const size = isSelected ? 34 : 24;
      const icon = L.divIcon({
        className: "",
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `
          <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
            ${
              isSelected
                ? `<span class="user-pulse-ring" style="position:absolute;width:32px;height:32px;border-radius:9999px;background:rgba(17,24,39,0.28);"></span>`
                : ""
            }
            <div style="width:${size}px;height:${size}px;border-radius:9999px;background:${
              isSelected
                ? isDark
                  ? "#ffffff"
                  : "#111827"
                : isDark
                  ? "#1e293b"
                  : "#ffffff"
            };color:${
              isSelected
                ? isDark
                  ? "#111827"
                  : "#ffffff"
                : isDark
                  ? "#f8fafc"
                  : "#111827"
            };border:2px solid ${
              isSelected ? "#2563EB" : isDark ? "#475569" : "#cbd5e1"
            };display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.22);transition:transform 0.18s ease;">
              <svg width="${isSelected ? 14 : 11}" height="${
                isSelected ? 14 : 11
              }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/>
                <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
                <circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>
              </svg>
            </div>
          </div>
        `,
      });

      const marker = L.marker([stop.lat, stop.lng], { icon });
      marker.bindTooltip(`${stop.name} · ${stop.code}`, {
        direction: "top",
        offset: [0, -12],
      });
      if (onSelectStop) {
        marker.on("click", () => onSelectStop(stop));
      }
      marker.addTo(layer);
    });
  }, [stops, selectedStopId, onSelectStop, theme]);

  // Smoothly interpolate live bus markers with route number pill + heading arrow
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const currentIds = new Set(buses.map((b) => b.id));
    busMarkersRef.current.forEach((entry, id) => {
      if (!currentIds.has(id)) {
        if (entry.animFrame) cancelAnimationFrame(entry.animFrame);
        entry.marker.remove();
        busMarkersRef.current.delete(id);
      }
    });

    buses.forEach((bus) => {
      const iconHtml = `
        <div style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:9999px;background:${bus.route_color};color:#ffffff;border:2px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.28);font-size:11px;font-weight:700;letter-spacing:-0.02em;white-space:nowrap;">
          <span>${bus.route_number}</span>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="#ffffff" style="transform:rotate(${bus.heading}deg);flex-shrink:0;">
            <path d="M12 2L19 21L12 17L5 21L12 2Z"/>
          </svg>
        </div>
      `;

      const icon = L.divIcon({
        className: "",
        iconSize: [54, 24],
        iconAnchor: [27, 12],
        html: iconHtml,
      });

      const existing = busMarkersRef.current.get(bus.id);
      if (!existing) {
        const marker = L.marker([bus.lat, bus.lng], { icon, zIndexOffset: 500 }).addTo(
          map
        );
        marker.bindTooltip(
          `${bus.route_number} · ${bus.plate_number} · ${Math.round(bus.speed_kmh)} km/h`,
          { direction: "top", offset: [0, -14] }
        );
        if (onSelectBus) {
          marker.on("click", () => onSelectBus(bus));
        }
        busMarkersRef.current.set(bus.id, {
          marker,
          lat: bus.lat,
          lng: bus.lng,
        });
      } else {
        existing.marker.setIcon(icon);
        existing.marker.setTooltipContent(
          `${bus.route_number} · ${bus.plate_number} · ${Math.round(bus.speed_kmh)} km/h`
        );

        if (existing.animFrame) {
          cancelAnimationFrame(existing.animFrame);
        }

        const startLat = existing.lat;
        const startLng = existing.lng;
        const targetLat = bus.lat;
        const targetLng = bus.lng;
        const durationMs = 1200;
        const startTime = performance.now();

        const step = (now: number) => {
          const t = Math.min(1, (now - startTime) / durationMs);
          const eased = 1 - Math.pow(1 - t, 3);
          const nextLat = startLat + (targetLat - startLat) * eased;
          const nextLng = startLng + (targetLng - startLng) * eased;
          existing.marker.setLatLng([nextLat, nextLng]);
          existing.lat = nextLat;
          existing.lng = nextLng;
          if (t < 1) {
            existing.animFrame = requestAnimationFrame(step);
          }
        };

        existing.animFrame = requestAnimationFrame(step);
      }
    });
  }, [buses]);

  return (
    <div
      ref={containerRef}
      className={className}
      aria-label="Interactive Hyderabad transit map"
    />
  );
}
