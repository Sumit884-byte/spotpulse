# SpotPulse

**Location demand heatmap & spot advisor for mobile food vendors.** It helps a food truck, cart or pop-up decide where to set up *before* driving there.

Built with Next.js (App Router) + React 19, Tailwind CSS v4, Leaflet, and a low-cost backend that reads from a cache first (in-memory by default, Supabase/Postgres when configured).

**UI:** [shadcn/ui](https://ui.shadcn.com) (Radix base, Nova preset; dark-only theme tokens in `app/globals.css`) and [Magic UI](https://magicui.design) motion components, all copied into `components/ui/`. Add more with `npx shadcn@latest add <name>` or `npx shadcn@latest add https://magicui.design/r/<name>.json`. Two local tweaks to the primitives: an `xl` size on Button and Toggle, a `chip` variant on Toggle (both for thumb-friendly controls), and track/range/thumb class hooks on Slider and Progress.

**Demo video:** https://youtu.be/YdKZUG6Lz4E

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

It runs with **no API keys**: the venue busyness curves are synthetic baselines, diner requests are seeded, and data is stored in memory. Live weather comes from Open-Meteo, which needs no key. Copy `.env.example` to `.env.local` to turn on the real services.

> If `next dev`/`next build` (Turbopack) fails in a restricted sandbox with "binding to a port: Operation not permitted", use `next build --webpack`.

## Screens

| Route | What it does |
|---|---|
| `/` **Heatmap** | City map with a colour-coded Demand Score (0–100) for each zone. A time-of-day slider covers Breakfast, Lunch, Afternoon, Evening and Late Night, with a 7-day picker. Toggles show diner-request pins and competing trucks. Tap a zone to see its score badge, peak window, dwell time, **3 "why it's hot" bullets**, an hour-by-hour chart, the signal breakdown, and a Navigate button. Deep link format: `/?zone=medical&window=lunch`. |
| `/plan` **Where should I park?** | Enter cuisine, operating hours, max travel radius (from GPS or downtown), competition preference, and Today or Best day this week. Returns the top 5 ranked spots with peak window, dwell time, drive time, reasons, and Google Maps navigation. Your logged shifts personalize the ranking. |
| `/log` **Shift log** | End-of-shift check-in: pick the spot (or detect it by GPS), set the hours, then tap once on 🐢 Slow / 👍 Steady / 🔥 Sold Out. Builds a **private heatmap** and a ranking of your best spots. Logs live on the device (with an optional server backup keyed to an anonymous device id). |
| `/request` **Diner portal** | No-login page where diners drop a pin, pick a cuisine and an optional time window, and upvote nearby requests. Includes a QR code and share link for posting in lobbies or on campus boards. |

### Phone, tablet and desktop

The app is mobile-first and adapts at two breakpoints:

| Size | Navigation | Layout |
|---|---|---|
| Phone (< 768 px) | Floating bottom tab bar | Single column; zone details open as a bottom sheet |
| Tablet (768–1023 px) | 88 px icon rail on the left | Wider single column (2-up result and spot cards); heatmap controls float bottom-left; zone details slide in from the right |
| Desktop (≥ 1024 px) | 256 px sidebar with descriptions | Two columns: planner form and log check-in stay visible beside results and history; the diner map gets a tall left column; heatmap controls become a full-height left panel with a vertical top-spots list |

## How the Demand Score works

`lib/server/scoring.ts`

```
hourly demand = 0.42·Busyness + 0.18·Street + 0.22·Catalysts + 0.18·Requests
                × competition multiplier (gap −8%/truck · balanced −3.5% · cluster +3%)
window score  = 0.6·peak hour + 0.4·window mean
```

| Signal | Source | Notes |
|---|---|---|
| **Busyness** | BestTime-style 7×24 hourly curves for each zone's anchor venues (office, nightlife, campus, park, retail, hospital, residential, transit) | Adjusted for holidays, campus breaks, and weather on outdoor venues |
| **Street context** | OSM-style corridor tags: pedestrian / secondary / primary, intersection legs, visibility | Static; favours walkable secondary streets and multi-leg junctions |
| **Catalysts** | Recurring and seasonal events, holidays, hourly weather (Open-Meteo) | Neutral value is 30 |
| **Diner requests** | Crowdsourced pins | Votes decay with a 24 h half-life and are weighted by time-window match |

The planner adds a **cuisine-affinity** layer (for example, coffee scores higher near transit and offices in the morning, pizza near nightlife late at night), a penalty for trucks selling the same cuisine, a bonus or penalty from your own history, and a small distance cost.

## Low-cost data architecture

```
Open-Meteo (free) ─┐
BestTime (credits) ─┼─► cached() ─► memory ─► Supabase api_cache ─► scoring ─► API ─► UI
OSM corridors ─────┘        ▲ request coalescing, TTLs, monthly call budget
```

- **BestTime**: add a real venue to any anchor in `lib/city.ts` (`besttime: { name, address }`) and set `BESTTIME_API_KEY_PRIVATE`. Each forecast is a weekly pattern cached for `BESTTIME_TTL_DAYS` (default 7). `BESTTIME_MONTHLY_CALL_BUDGET` sets a hard cap on calls; once it is reached, the app serves the stale forecast or the baseline.
- **Smart refresh**: `GET /api/cron/refresh?maxAgeDays=28&limit=10` (with `Authorization: Bearer $CRON_SECRET`) re-fetches only stale forecasts, highest-weight anchors first. Schedule it weekly with Vercel Cron or Supabase `pg_cron`.
- **Weather**: one city-wide 16-day call, cached for 1 hour.
- **Supabase**: run `supabase/schema.sql`, then set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. This persists the cache, diner requests, and shift logs. Row-level security (RLS) is on and the tables are only reached server-side.
- **Map tiles**: Esri Dark Gray Canvas by default. Set `NEXT_PUBLIC_TILE_URL` to use Mapbox, MapTiler or Stadia instead.

## API

| Method | Route | |
|---|---|---|
| GET | `/api/zones?date=YYYY-MM-DD&window=lunch&comp=balanced` | Scored zones, requests, trucks, weather |
| POST | `/api/plan` | `{ cuisine, startHour, endHour, radiusKm, origin, scope, competition, history }` |
| GET/POST | `/api/requests` | List or create diner requests; `{action:"upvote", id}`. Rate-limited per IP |
| GET/POST | `/api/shifts` | Optional backup of shift logs by anonymous `vendorId` |
| GET | `/api/meta` | Zones list and backend status (BestTime usage, Supabase on/off) |
| GET | `/api/cron/refresh` | Budget-aware BestTime refresh |

## Adapting to another city

Edit `lib/city.ts` (zones, anchors, corridors, events, holidays, trucks) and `CITY` in `lib/constants.ts`. You can generate corridor data from OpenStreetMap with an Overpass query such as `way[highway~"pedestrian|secondary|primary"](around:400,lat,lng)`, counting node degree at each junction.

## Demo data caveat

The seeded busyness curves, events, trucks and diner requests are **illustrative only**, and the venue names are generic archetypes. Connect BestTime and real event feeds before relying on the scores.

## License

[MIT](LICENSE)
