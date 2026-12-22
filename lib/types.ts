export type Archetype =
  | "office"
  | "nightlife"
  | "campus"
  | "park"
  | "retail"
  | "hospital"
  | "residential"
  | "transit";

export type WindowId = "breakfast" | "lunch" | "afternoon" | "evening" | "latenight";

export type Cuisine =
  | "tacos"
  | "burgers"
  | "coffee"
  | "bbq"
  | "asian"
  | "pizza"
  | "dessert"
  | "vegan"
  | "sandwiches";

export type SalesTier = "slow" | "steady" | "soldout";

/** OSM-style street classification (maps from highway=* tags). */
export type StreetType = "pedestrian" | "secondary" | "primary" | "residential" | "service";

export type CompetitionMode = "gap" | "balanced" | "cluster";

export interface AnchorVenue {
  id: string;
  name: string;
  archetype: Archetype;
  /** Share of this zone's foot traffic this anchor represents (weights are normalized). */
  weight: number;
  /** Average dwell time in minutes (BestTime returns this per venue). */
  dwellMin: number;
  outdoor?: boolean;
  /** Real venue to query on BestTime. Leave undefined to use the synthetic baseline curve. */
  besttime?: { name: string; address: string };
}

export interface Corridor {
  name: string;
  type: StreetType;
  /** Number of street segments meeting at the key intersection (3 = T, 4 = cross, 5+ = multi-leg). */
  intersectionLegs: number;
  /** 0–1: sight lines / signage visibility from approaching traffic. */
  visibility: number;
}

export interface Zone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusM: number;
  venues: AnchorVenue[];
  corridors: Corridor[];
}

export interface CityEvent {
  id: string;
  zoneId: string;
  label: string;
  kind: "concert" | "market" | "sports" | "festival" | "office" | "community";
  /** Recurring weekly: 0 = Mon … 6 = Sun. */
  weekdays?: number[];
  /** Inclusive ISO date range for one-off or seasonal events. */
  from?: string;
  to?: string;
  startHour: number;
  /** May exceed 24 for events running past midnight. */
  endHour: number;
  /** Additive boost to the catalyst signal (0–60). */
  boost: number;
}

export interface Holiday {
  date: string;
  name: string;
  kind: "closed" | "leisure" | "eve";
}

export interface DinerRequest {
  id: string;
  lat: number;
  lng: number;
  cuisine: Cuisine;
  window?: WindowId;
  votes: number;
  note?: string;
  createdAt: string;
}

export interface ActiveTruck {
  id: string;
  name: string;
  cuisine: Cuisine;
  lat: number;
  lng: number;
  zoneId: string;
  windows: WindowId[];
  /** Days it is usually out, 0 = Mon. */
  weekdays: number[];
}

export interface ShiftLog {
  id: string;
  vendorId?: string;
  zoneId: string;
  lat: number;
  lng: number;
  date: string;
  dow: number;
  startHour: number;
  endHour: number;
  tier: SalesTier;
  cuisine?: Cuisine;
  createdAt: string;
}

export interface Reason {
  icon: string;
  text: string;
  strength: number;
}

export interface Signals {
  busyness: number;
  street: number;
  catalysts: number;
  requests: number;
}

export interface ScoredZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusM: number;
  score: number;
  signals: Signals;
  peak: { start: number; end: number; label: string };
  dwellMin: number;
  reasons: Reason[];
  warnings: string[];
  competitors: number;
  competitorCuisines: Cuisine[];
  requestCount: number;
  topCuisines: Cuisine[];
  events: string[];
  /** Demand per hour across the window, for the mini chart. */
  hourly: { hour: number; score: number }[];
  dataSource: "besttime" | "baseline";
}

export interface WeatherSummary {
  available: boolean;
  label: string;
  tempF?: number;
  precipPct?: number;
  icon: string;
}

export interface ZonesResponse {
  date: string;
  window: WindowId;
  generatedAt: string;
  weather: WeatherSummary;
  holiday?: string;
  notes: string[];
  zones: ScoredZone[];
  requests: DinerRequest[];
  trucks: ActiveTruck[];
}

export interface PlanInput {
  cuisine: Cuisine;
  startHour: number;
  endHour: number;
  radiusKm: number;
  origin: { lat: number; lng: number };
  scope: "today" | "week";
  competition: CompetitionMode;
  history?: ShiftLog[];
  date?: string;
}

export interface PlanResult {
  rank: number;
  zoneId: string;
  name: string;
  lat: number;
  lng: number;
  date: string;
  dayLabel: string;
  score: number;
  peak: { start: number; end: number; label: string };
  dwellMin: number;
  distanceKm: number;
  driveMin: number;
  sameCuisineTrucks: number;
  reasons: Reason[];
  warnings: string[];
  navigateUrl: string;
}
