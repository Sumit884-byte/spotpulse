/**
 * Seed data for the demo city (Austin, TX).
 *
 * Zones are hand-drawn demand areas, each with:
 *  - anchor venues: an archetype (drives the baseline hourly curve) and an optional `besttime`
 *    venue to query for a real forecast once an API key is configured;
 *  - corridors: walkability / intersection context, shaped like what an OpenStreetMap
 *    Overpass query returns (highway=* type + node degree at the key junction).
 *
 * Venue names here are generic archetypes, not real businesses. Busyness values are
 * synthetic baselines until BestTime is configured.
 */
import type { ActiveTruck, CityEvent, Holiday, Zone } from "./types";

export const ZONES: Zone[] = [
  {
    id: "congress",
    name: "Congress Ave Core",
    lat: 30.2672,
    lng: -97.7431,
    radiusM: 420,
    venues: [
      { id: "congress-office", name: "Office towers", archetype: "office", weight: 0.6, dwellMin: 40 },
      { id: "congress-transit", name: "Bus rapid transit stops", archetype: "transit", weight: 0.2, dwellMin: 10 },
      { id: "congress-hotel", name: "Hotel lobbies & retail", archetype: "retail", weight: 0.2, dwellMin: 35 },
    ],
    corridors: [
      { name: "Congress Ave & 6th St", type: "primary", intersectionLegs: 4, visibility: 0.95 },
      { name: "Brazos St", type: "secondary", intersectionLegs: 4, visibility: 0.7 },
    ],
  },
  {
    id: "sixth",
    name: "6th St Entertainment",
    lat: 30.2673,
    lng: -97.7385,
    radiusM: 340,
    venues: [
      { id: "sixth-bars", name: "Bar strip", archetype: "nightlife", weight: 0.75, dwellMin: 85 },
      { id: "sixth-music", name: "Live music venues", archetype: "nightlife", weight: 0.25, dwellMin: 120 },
    ],
    corridors: [
      { name: "E 6th St (closed to cars Fri–Sat nights)", type: "pedestrian", intersectionLegs: 4, visibility: 0.9 },
      { name: "Trinity St & 6th", type: "secondary", intersectionLegs: 4, visibility: 0.7 },
    ],
  },
  {
    id: "rainey",
    name: "Rainey St",
    lat: 30.2585,
    lng: -97.7387,
    radiusM: 300,
    venues: [
      { id: "rainey-bars", name: "Bungalow bars", archetype: "nightlife", weight: 0.6, dwellMin: 95 },
      { id: "rainey-res", name: "High-rise residences", archetype: "residential", weight: 0.4, dwellMin: 0 },
    ],
    corridors: [
      { name: "Rainey St", type: "secondary", intersectionLegs: 3, visibility: 0.8 },
      { name: "Davis St & Rainey", type: "residential", intersectionLegs: 3, visibility: 0.6 },
    ],
  },
  {
    id: "drag",
    name: "UT Campus / Guadalupe",
    lat: 30.286,
    lng: -97.742,
    radiusM: 480,
    venues: [
      { id: "drag-campus", name: "University commons", archetype: "campus", weight: 0.7, dwellMin: 50 },
      { id: "drag-retail", name: "Guadalupe storefronts", archetype: "retail", weight: 0.3, dwellMin: 25 },
    ],
    corridors: [
      { name: "Guadalupe St & 24th St", type: "primary", intersectionLegs: 4, visibility: 0.9 },
      { name: "W 24th St", type: "secondary", intersectionLegs: 4, visibility: 0.75 },
    ],
  },
  {
    id: "east6",
    name: "East 6th & Chicon",
    lat: 30.2625,
    lng: -97.7255,
    radiusM: 380,
    venues: [
      { id: "east6-bars", name: "Patio bars", archetype: "nightlife", weight: 0.45, dwellMin: 80 },
      { id: "east6-res", name: "Bungalow neighborhood", archetype: "residential", weight: 0.35, dwellMin: 0 },
      { id: "east6-retail", name: "Cafés & boutiques", archetype: "retail", weight: 0.2, dwellMin: 30 },
    ],
    corridors: [
      { name: "E 6th St & Chicon St", type: "secondary", intersectionLegs: 4, visibility: 0.8 },
      { name: "E 5th St", type: "residential", intersectionLegs: 3, visibility: 0.5 },
    ],
  },
  {
    id: "soco",
    name: "South Congress",
    lat: 30.249,
    lng: -97.75,
    radiusM: 420,
    venues: [
      { id: "soco-retail", name: "Shopping strip", archetype: "retail", weight: 0.6, dwellMin: 45 },
      { id: "soco-night", name: "Music & dining", archetype: "nightlife", weight: 0.2, dwellMin: 90 },
      { id: "soco-res", name: "Travis Heights homes", archetype: "residential", weight: 0.2, dwellMin: 0 },
    ],
    corridors: [
      { name: "S Congress Ave & Elizabeth St", type: "primary", intersectionLegs: 4, visibility: 0.95 },
      { name: "Elizabeth St", type: "secondary", intersectionLegs: 3, visibility: 0.6 },
    ],
  },
  {
    id: "zilker",
    name: "Zilker Park Lawn",
    lat: 30.2669,
    lng: -97.7729,
    radiusM: 520,
    venues: [
      { id: "zilker-park", name: "Great lawn & trails", archetype: "park", weight: 0.85, dwellMin: 110, outdoor: true },
      { id: "zilker-res", name: "Barton Hills homes", archetype: "residential", weight: 0.15, dwellMin: 0 },
    ],
    corridors: [
      { name: "Barton Springs Rd & Stratford Dr", type: "primary", intersectionLegs: 3, visibility: 0.8 },
      { name: "Park loop path", type: "pedestrian", intersectionLegs: 3, visibility: 0.6 },
    ],
  },
  {
    id: "capitol",
    name: "Capitol Complex",
    lat: 30.2747,
    lng: -97.7404,
    radiusM: 400,
    venues: [
      { id: "capitol-gov", name: "State office buildings", archetype: "office", weight: 0.8, dwellMin: 35 },
      { id: "capitol-grounds", name: "Capitol grounds", archetype: "park", weight: 0.2, dwellMin: 40, outdoor: true },
    ],
    corridors: [
      { name: "11th St & Congress Ave", type: "primary", intersectionLegs: 4, visibility: 0.9 },
      { name: "E 15th St", type: "primary", intersectionLegs: 3, visibility: 0.7 },
    ],
  },
  {
    id: "seaholm",
    name: "2nd St / Seaholm",
    lat: 30.2665,
    lng: -97.752,
    radiusM: 380,
    venues: [
      { id: "seaholm-office", name: "Tech offices", archetype: "office", weight: 0.45, dwellMin: 40 },
      { id: "seaholm-retail", name: "2nd St shops & library", archetype: "retail", weight: 0.35, dwellMin: 50 },
      { id: "seaholm-res", name: "Downtown condos", archetype: "residential", weight: 0.2, dwellMin: 0 },
    ],
    corridors: [
      { name: "W 2nd St & Nueces St", type: "secondary", intersectionLegs: 4, visibility: 0.85 },
      { name: "N Lamar Blvd & Cesar Chavez", type: "primary", intersectionLegs: 5, visibility: 0.9 },
    ],
  },
  {
    id: "medical",
    name: "Medical District",
    lat: 30.276,
    lng: -97.734,
    radiusM: 380,
    venues: [
      { id: "medical-hosp", name: "Teaching hospital", archetype: "hospital", weight: 0.7, dwellMin: 70 },
      { id: "medical-school", name: "Medical school", archetype: "campus", weight: 0.3, dwellMin: 45 },
    ],
    corridors: [
      { name: "Red River St & 15th St", type: "secondary", intersectionLegs: 4, visibility: 0.7 },
      { name: "E 15th St", type: "primary", intersectionLegs: 3, visibility: 0.75 },
    ],
  },
  {
    id: "mueller",
    name: "Mueller Town Center",
    lat: 30.298,
    lng: -97.705,
    radiusM: 460,
    venues: [
      { id: "mueller-res", name: "Mueller neighborhoods", archetype: "residential", weight: 0.5, dwellMin: 0 },
      { id: "mueller-retail", name: "Town center retail", archetype: "retail", weight: 0.3, dwellMin: 40 },
      { id: "mueller-park", name: "Lake park & hangar", archetype: "park", weight: 0.2, dwellMin: 70, outdoor: true },
    ],
    corridors: [
      { name: "Aldrich St", type: "pedestrian", intersectionLegs: 3, visibility: 0.75 },
      { name: "Mueller Blvd & Philomena St", type: "secondary", intersectionLegs: 4, visibility: 0.7 },
    ],
  },
  {
    id: "domain",
    name: "The Domain",
    lat: 30.402,
    lng: -97.725,
    radiusM: 520,
    venues: [
      { id: "domain-retail", name: "Outdoor mall", archetype: "retail", weight: 0.55, dwellMin: 75 },
      { id: "domain-office", name: "Tech campus offices", archetype: "office", weight: 0.35, dwellMin: 40 },
      { id: "domain-night", name: "Rooftop bars", archetype: "nightlife", weight: 0.1, dwellMin: 80 },
    ],
    corridors: [
      { name: "Rock Rose Ave", type: "pedestrian", intersectionLegs: 4, visibility: 0.9 },
      { name: "Burnet Rd & Braker Ln", type: "primary", intersectionLegs: 4, visibility: 0.85 },
    ],
  },
  {
    id: "eastcc",
    name: "East Cesar Chavez",
    lat: 30.258,
    lng: -97.727,
    radiusM: 380,
    venues: [
      { id: "eastcc-res", name: "Holly neighborhood", archetype: "residential", weight: 0.6, dwellMin: 0 },
      { id: "eastcc-night", name: "Taprooms & patios", archetype: "nightlife", weight: 0.2, dwellMin: 75 },
      { id: "eastcc-retail", name: "Corner shops", archetype: "retail", weight: 0.2, dwellMin: 20 },
    ],
    corridors: [
      { name: "E Cesar Chavez St & Chicon St", type: "secondary", intersectionLegs: 4, visibility: 0.7 },
      { name: "Holly St", type: "residential", intersectionLegs: 3, visibility: 0.45 },
    ],
  },
  {
    id: "barton",
    name: "Barton Springs Rd",
    lat: 30.261,
    lng: -97.76,
    radiusM: 360,
    venues: [
      { id: "barton-park", name: "Riverside trail access", archetype: "park", weight: 0.4, dwellMin: 60, outdoor: true },
      { id: "barton-retail", name: "Restaurant row", archetype: "retail", weight: 0.4, dwellMin: 55 },
      { id: "barton-res", name: "Apartments", archetype: "residential", weight: 0.2, dwellMin: 0 },
    ],
    corridors: [
      { name: "Barton Springs Rd & S Lamar", type: "primary", intersectionLegs: 4, visibility: 0.9 },
      { name: "Riverside Dr", type: "secondary", intersectionLegs: 3, visibility: 0.6 },
    ],
  },
  {
    id: "hydepark",
    name: "Hyde Park / North Loop",
    lat: 30.306,
    lng: -97.73,
    radiusM: 420,
    venues: [
      { id: "hydepark-res", name: "Historic neighborhood", archetype: "residential", weight: 0.7, dwellMin: 0 },
      { id: "hydepark-campus", name: "Grad student housing", archetype: "campus", weight: 0.3, dwellMin: 30 },
    ],
    corridors: [
      { name: "Duval St & 43rd St", type: "secondary", intersectionLegs: 4, visibility: 0.65 },
      { name: "Speedway", type: "residential", intersectionLegs: 3, visibility: 0.5 },
    ],
  },
  {
    id: "riverside",
    name: "East Riverside",
    lat: 30.2405,
    lng: -97.729,
    radiusM: 460,
    venues: [
      { id: "riverside-res", name: "Student apartments", archetype: "residential", weight: 0.5, dwellMin: 0 },
      { id: "riverside-campus", name: "Community college", archetype: "campus", weight: 0.3, dwellMin: 40 },
      { id: "riverside-transit", name: "Rapid bus line", archetype: "transit", weight: 0.2, dwellMin: 10 },
    ],
    corridors: [
      { name: "E Riverside Dr & Pleasant Valley", type: "primary", intersectionLegs: 4, visibility: 0.8 },
      { name: "Wickersham Ln", type: "secondary", intersectionLegs: 3, visibility: 0.55 },
    ],
  },
];

export const ZONE_BY_ID = new Map(ZONES.map((z) => [z.id, z]));

export const EVENTS: CityEvent[] = [
  { id: "mueller-market", zoneId: "mueller", label: "Sunday farmers market", kind: "market", weekdays: [6], startHour: 10, endHour: 14, boost: 40 },
  { id: "zilker-weekend", zoneId: "zilker", label: "Weekend park crowds & pickup sports", kind: "community", weekdays: [5, 6], startHour: 10, endHour: 18, boost: 22 },
  { id: "sixth-music", zoneId: "sixth", label: "Live music lineup", kind: "concert", weekdays: [3, 4, 5], startHour: 20, endHour: 26, boost: 30 },
  { id: "capitol-lunch", zoneId: "capitol", label: "Office lunch rush (in-office days)", kind: "office", weekdays: [1, 2, 3], startHour: 11, endHour: 14, boost: 15 },
  { id: "domain-shop", zoneId: "domain", label: "Weekend shopping peak", kind: "community", weekdays: [5], startHour: 12, endHour: 18, boost: 20 },
  { id: "soco-fair", zoneId: "soco", label: "Thursday night street fair", kind: "market", weekdays: [3], startHour: 18, endHour: 22, boost: 30 },
  { id: "drag-study", zoneId: "drag", label: "Late-night study crowd", kind: "community", weekdays: [0, 1, 2, 3], startHour: 20, endHour: 24, boost: 15 },
  { id: "seaholm-concert", zoneId: "seaholm", label: "Friday outdoor concert series", kind: "concert", weekdays: [4], startHour: 19, endHour: 23, boost: 35 },
  { id: "rainey-brunch", zoneId: "rainey", label: "Sunday brunch & patio crowd", kind: "community", weekdays: [6], startHour: 11, endHour: 15, boost: 20 },
  { id: "eastcc-night", zoneId: "eastcc", label: "Saturday night market", kind: "market", weekdays: [5], startHour: 17, endHour: 22, boost: 35 },
  { id: "riverside-game", zoneId: "riverside", label: "Weeknight rec-league games", kind: "sports", weekdays: [1, 3], startHour: 18, endHour: 21, boost: 15 },
  // Seasonal / one-off
  { id: "zilker-lights", zoneId: "zilker", label: "Holiday lights trail", kind: "festival", from: "2026-12-06", to: "2027-01-03", startHour: 17, endHour: 23, boost: 40 },
  { id: "nye-downtown", zoneId: "congress", label: "New Year's Eve fireworks crowd", kind: "festival", from: "2026-12-31", to: "2026-12-31", startHour: 20, endHour: 26, boost: 60 },
  { id: "nye-rainey", zoneId: "rainey", label: "New Year's Eve parties", kind: "festival", from: "2026-12-31", to: "2026-12-31", startHour: 20, endHour: 26, boost: 45 },
  { id: "marathon", zoneId: "capitol", label: "City marathon finish line", kind: "sports", from: "2027-02-14", to: "2027-02-14", startHour: 7, endHour: 13, boost: 55 },
];

export const HOLIDAYS: Holiday[] = [
  { date: "2026-11-26", name: "Thanksgiving", kind: "closed" },
  { date: "2026-12-24", name: "Christmas Eve", kind: "eve" },
  { date: "2026-12-25", name: "Christmas Day", kind: "closed" },
  { date: "2026-12-31", name: "New Year's Eve", kind: "eve" },
  { date: "2027-01-01", name: "New Year's Day", kind: "leisure" },
  { date: "2027-01-18", name: "MLK Day", kind: "leisure" },
  { date: "2027-02-15", name: "Presidents Day", kind: "leisure" },
  { date: "2027-05-31", name: "Memorial Day", kind: "leisure" },
  { date: "2027-07-05", name: "Independence Day (observed)", kind: "leisure" },
  { date: "2027-09-06", name: "Labor Day", kind: "leisure" },
];

/** Academic breaks: campus anchors drop sharply. */
export const CAMPUS_BREAKS: { from: string; to: string; label: string }[] = [
  { from: "2026-12-12", to: "2027-01-18", label: "Campus winter break" },
  { from: "2027-03-15", to: "2027-03-20", label: "Spring break" },
  { from: "2027-05-15", to: "2027-08-23", label: "Campus summer session" },
];

export const TRUCKS: ActiveTruck[] = [
  { id: "t1", name: "Taco Rover", cuisine: "tacos", lat: 30.2668, lng: -97.7392, zoneId: "sixth", windows: ["latenight", "evening"], weekdays: [3, 4, 5] },
  { id: "t2", name: "Smoke Wagon", cuisine: "bbq", lat: 30.2655, lng: -97.7515, zoneId: "seaholm", windows: ["lunch"], weekdays: [0, 1, 2, 3, 4] },
  { id: "t3", name: "Bean Cycle", cuisine: "coffee", lat: 30.2678, lng: -97.7428, zoneId: "congress", windows: ["breakfast"], weekdays: [0, 1, 2, 3, 4] },
  { id: "t4", name: "Noodle Nomad", cuisine: "asian", lat: 30.2853, lng: -97.7415, zoneId: "drag", windows: ["lunch", "afternoon"], weekdays: [0, 1, 2, 3] },
  { id: "t5", name: "Slice Shuttle", cuisine: "pizza", lat: 30.2589, lng: -97.7383, zoneId: "rainey", windows: ["latenight"], weekdays: [4, 5] },
  { id: "t6", name: "Scoop Dreams", cuisine: "dessert", lat: 30.2497, lng: -97.7497, zoneId: "soco", windows: ["afternoon", "evening"], weekdays: [3, 4, 5, 6] },
  { id: "t7", name: "Burger Bus", cuisine: "burgers", lat: 30.2672, lng: -97.7381, zoneId: "sixth", windows: ["latenight"], weekdays: [4, 5] },
  { id: "t8", name: "Green Machine", cuisine: "vegan", lat: 30.2985, lng: -97.7055, zoneId: "mueller", windows: ["lunch", "evening"], weekdays: [5, 6] },
  { id: "t9", name: "Al Pastor Express", cuisine: "tacos", lat: 30.2584, lng: -97.7265, zoneId: "eastcc", windows: ["evening", "latenight"], weekdays: [4, 5, 6] },
  { id: "t10", name: "Deli on Wheels", cuisine: "sandwiches", lat: 30.2752, lng: -97.7408, zoneId: "capitol", windows: ["lunch"], weekdays: [0, 1, 2, 3] },
  { id: "t11", name: "Kettle Corn Co.", cuisine: "dessert", lat: 30.2672, lng: -97.7735, zoneId: "zilker", windows: ["afternoon", "evening"], weekdays: [5, 6] },
  { id: "t12", name: "Brisket Bros", cuisine: "bbq", lat: 30.4015, lng: -97.7245, zoneId: "domain", windows: ["lunch", "evening"], weekdays: [4, 5, 6] },
  { id: "t13", name: "Taco Tío", cuisine: "tacos", lat: 30.2861, lng: -97.7425, zoneId: "drag", windows: ["breakfast", "lunch"], weekdays: [0, 1, 2, 3, 4] },
];
