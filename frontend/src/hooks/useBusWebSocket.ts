import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, WS_BASE_URL } from "../api/client";
import type { Bus, BusWsMessage } from "../types";

export function useBusWebSocket() {
  const [wsBuses, setWsBuses] = useState<Bus[] | null>(null);
  const [connected, setConnected] = useState(false);
  const reconnectTimer = useRef<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // Polling fallback when WebSocket is disconnected
  const { data: polledBuses } = useQuery({
    queryKey: ["buses", "fallback"],
    queryFn: () => api.buses.list(),
    refetchInterval: connected ? false : 3000,
    staleTime: 2500,
  });

  useEffect(() => {
    let unmounted = false;

    function connect() {
      if (unmounted) return;
      try {
        const ws = new WebSocket(WS_BASE_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!unmounted) setConnected(true);
        };

        ws.onmessage = (event) => {
          if (unmounted) return;
          try {
            const msg = JSON.parse(event.data) as BusWsMessage;
            if (msg.type === "bus_positions" && Array.isArray(msg.buses)) {
              setWsBuses(msg.buses);
            }
          } catch {
            // ignore malformed payload
          }
        };

        ws.onclose = () => {
          if (unmounted) return;
          setConnected(false);
          reconnectTimer.current = window.setTimeout(connect, 3000);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setConnected(false);
        reconnectTimer.current = window.setTimeout(connect, 3000);
      }
    }

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer.current !== null) {
        window.clearTimeout(reconnectTimer.current);
      }
      wsRef.current?.close();
    };
  }, []);

  return {
    buses: wsBuses ?? polledBuses ?? [],
    isLiveWs: connected,
  };
}
