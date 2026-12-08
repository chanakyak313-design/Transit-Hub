import type {
  ApiErrorPayload,
  ArrivalItem,
  Bus,
  BusEtaResponse,
  FavoriteItem,
  NearbyStopItem,
  PaginatedStopsResponse,
  RouteDetail,
  RouteSummary,
  StopDetail,
  StopSummary,
  TokenResponse,
  User,
} from "../types";

const isLocalHost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

const DEFAULT_API_BASE = isLocalHost
  ? "http://localhost:8000/api/v1"
  : "https://transit-hub.onrender.com/api/v1";

const DEFAULT_WS_URL = isLocalHost
  ? "ws://localhost:8000/ws/buses"
  : "wss://transit-hub.onrender.com/ws/buses";

const envApiBase = import.meta.env.VITE_API_BASE_URL;
const envWsUrl = import.meta.env.VITE_WS_URL;

const isEnvLocal = (url?: string) =>
  Boolean(url && (url.includes("localhost") || url.includes("127.0.0.1")));

const API_BASE_URL =
  !isLocalHost && (!envApiBase || isEnvLocal(envApiBase))
    ? DEFAULT_API_BASE
    : envApiBase || DEFAULT_API_BASE;

export const WS_BASE_URL =
  !isLocalHost && (!envWsUrl || isEnvLocal(envWsUrl))
    ? DEFAULT_WS_URL
    : envWsUrl || DEFAULT_WS_URL;

const ACCESS_KEY = "transithub_access_token";
const REFRESH_KEY = "transithub_refresh_token";

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function getStoredTokens(): {
  accessToken: string | null;
  refreshToken: string | null;
} {
  return {
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  };
}

export function setStoredTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearStoredTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

let refreshPromise: Promise<string | null> | null = null;

async function silentRefreshToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) {
        clearStoredTokens();
        return null;
      }
      const data = (await res.json()) as TokenResponse;
      setStoredTokens(data.access_token, data.refresh_token);
      return data.access_token;
    } catch {
      clearStoredTokens();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  auth = false,
  retry = true
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (auth) {
    const { accessToken } = getStoredTokens();
    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && auth && retry) {
    const newAccess = await silentRefreshToken();
    if (newAccess) {
      return request<T>(path, options, auth, false);
    }
  }

  if (!res.ok) {
    let code = `HTTP_${res.status}`;
    let message = res.statusText || "Request failed";
    try {
      const errBody = (await res.json()) as ApiErrorPayload;
      if (errBody?.error) {
        code = errBody.error.code;
        message = errBody.error.message;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(code, message, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export const api = {
  auth: {
    register: (payload: { email: string; password: string; name: string }) =>
      request<TokenResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    login: (payload: { email: string; password: string }) =>
      request<TokenResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    refresh: (refresh_token: string) =>
      request<TokenResponse>("/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refresh_token }),
      }),
    me: () => request<User>("/auth/me", {}, true),
  },
  stops: {
    list: (page = 1, pageSize = 20) =>
      request<PaginatedStopsResponse>(`/stops?page=${page}&page_size=${pageSize}`),
    nearby: (lat: number, lng: number, radiusM = 10000) =>
      request<NearbyStopItem[]>(
        `/stops/nearby?lat=${lat}&lng=${lng}&radius_m=${radiusM}`
      ),
    search: (q: string) =>
      request<StopSummary[]>(`/stops/search?q=${encodeURIComponent(q)}`),
    get: (id: string) => request<StopDetail>(`/stops/${id}`),
    arrivals: (id: string) => request<ArrivalItem[]>(`/stops/${id}/arrivals`),
  },
  routes: {
    list: () => request<RouteSummary[]>("/routes"),
    get: (id: string) => request<RouteDetail>(`/routes/${id}`),
  },
  buses: {
    list: (routeId?: string) =>
      request<Bus[]>(routeId ? `/buses?route_id=${routeId}` : "/buses"),
    get: (id: string) => request<Bus>(`/buses/${id}`),
    eta: (busId: string, stopId: string) =>
      request<BusEtaResponse>(`/buses/${busId}/eta?stop_id=${stopId}`),
  },
  favorites: {
    list: () => request<FavoriteItem[]>("/favorites", {}, true),
    add: (stopId: string) =>
      request<FavoriteItem>(`/favorites/${stopId}`, { method: "POST" }, true),
    remove: (stopId: string) =>
      request<void>(`/favorites/${stopId}`, { method: "DELETE" }, true),
  },
};
