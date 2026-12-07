import type { Bus, RouteDetail, StopSummary } from "../types";

export interface DirectItinerary {
  type: "direct";
  route: RouteDetail;
  fromStopIdx: number;
  toStopIdx: number;
  stopCount: number;
  estimatedMinutes: number;
  nextBus: Bus | null;
}

export interface TransferItinerary {
  type: "transfer";
  firstRoute: RouteDetail;
  secondRoute: RouteDetail;
  transferStopName: string;
  transferStopId: string;
  firstLegStops: number;
  secondLegStops: number;
  totalStops: number;
  estimatedMinutes: number;
}

export type TripItinerary = DirectItinerary | TransferItinerary;

const AVG_MIN_PER_STOP = 6;

export function findTripItineraries(
  fromStopId: string,
  toStopId: string,
  routes: RouteDetail[],
  buses: Bus[]
): TripItinerary[] {
  if (!fromStopId || !toStopId || fromStopId === toStopId) {
    return [];
  }

  const direct: DirectItinerary[] = [];

  for (const route of routes) {
    const fromIdx = route.stops.findIndex((s) => s.stop_id === fromStopId);
    const toIdx = route.stops.findIndex((s) => s.stop_id === toStopId);
    if (fromIdx !== -1 && toIdx !== -1 && fromIdx < toIdx) {
      const stopCount = toIdx - fromIdx;
      const approachingBus =
        buses.find(
          (b) => b.route_id === route.id && b.current_segment_idx <= fromIdx
        ) ??
        buses.find((b) => b.route_id === route.id) ??
        null;

      direct.push({
        type: "direct",
        route,
        fromStopIdx: fromIdx,
        toStopIdx: toIdx,
        stopCount,
        estimatedMinutes: stopCount * AVG_MIN_PER_STOP,
        nextBus: approachingBus,
      });
    }
  }

  direct.sort((a, b) => a.stopCount - b.stopCount);
  if (direct.length > 0) {
    return direct;
  }

  // Fallback: 1-transfer itineraries
  const transfers: TransferItinerary[] = [];
  for (const r1 of routes) {
    const fromIdx = r1.stops.findIndex((s) => s.stop_id === fromStopId);
    if (fromIdx === -1) continue;

    for (let t1Idx = fromIdx + 1; t1Idx < r1.stops.length; t1Idx++) {
      const transferStop = r1.stops[t1Idx];
      for (const r2 of routes) {
        if (r2.id === r1.id) continue;
        const t2Idx = r2.stops.findIndex((s) => s.stop_id === transferStop.stop_id);
        const toIdx = r2.stops.findIndex((s) => s.stop_id === toStopId);
        if (t2Idx !== -1 && toIdx !== -1 && t2Idx < toIdx) {
          const firstLeg = t1Idx - fromIdx;
          const secondLeg = toIdx - t2Idx;
          const totalStops = firstLeg + secondLeg;
          transfers.push({
            type: "transfer",
            firstRoute: r1,
            secondRoute: r2,
            transferStopName: transferStop.name,
            transferStopId: transferStop.stop_id,
            firstLegStops: firstLeg,
            secondLegStops: secondLeg,
            totalStops,
            estimatedMinutes: totalStops * AVG_MIN_PER_STOP + 5,
          });
        }
      }
    }
  }

  transfers.sort((a, b) => a.totalStops - b.totalStops);
  return transfers.slice(0, 4);
}

export function getStopNameById(stops: StopSummary[], id: string): string {
  return stops.find((s) => s.id === id)?.name ?? "Selected stop";
}
