export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

export interface User {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface RouteBadge {
  id: string;
  number: string;
  name: string;
  color: string;
}

export interface StopSummary {
  id: string;
  name: string;
  code: string;
  lat: number;
  lng: number;
  address: string;
  created_at: string;
}

export interface ArrivalItem {
  bus_id: string;
  plate_number: string;
  route_id: string;
  route_number: string;
  route_name: string;
  route_color: string;
  destination: string;
  eta_minutes: number;
  estimated_arrival: string;
  distance_m: number;
  speed_kmh: number;
  status: string;
}

export interface NearbyStopItem extends StopSummary {
  distance_m: number;
  walking_minutes: number;
  routes: RouteBadge[];
  next_arrivals: ArrivalItem[];
}

export interface StopDetail extends StopSummary {
  routes: RouteBadge[];
}

export interface PaginatedStopsResponse {
  items: StopSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface RouteStopItem {
  stop_id: string;
  name: string;
  code: string;
  address: string;
  lat: number;
  lng: number;
  sequence: number;
}

export interface RouteSummary {
  id: string;
  number: string;
  name: string;
  color: string;
  start_stop_id: string;
  end_stop_id: string;
  stop_count: number;
}

export interface RouteDetail extends RouteSummary {
  stops: RouteStopItem[];
}

export interface Bus {
  id: string;
  plate_number: string;
  route_id: string;
  route_number: string;
  route_name: string;
  route_color: string;
  lat: number;
  lng: number;
  heading: number;
  speed_kmh: number;
  status: string;
  current_segment_idx: number;
  segment_progress: number;
  updated_at: string;
}

export interface BusEtaResponse {
  bus_id: string;
  plate_number: string;
  stop_id: string;
  stop_name: string;
  route_id: string;
  route_number: string;
  eta_minutes: number;
  estimated_arrival: string;
  distance_m: number;
  speed_kmh: number;
}

export interface FavoriteItem {
  id: string;
  stop_id: string;
  stop_name: string;
  stop_code: string;
  stop_address: string;
  lat: number;
  lng: number;
  created_at: string;
  next_arrival: ArrivalItem | null;
}

export interface BusWsMessage {
  type: "bus_positions";
  timestamp: string;
  buses: Bus[];
}
