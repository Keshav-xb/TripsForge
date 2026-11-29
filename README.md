<div align="center">

# TripsForge

### Turn a destination into a trip worth taking.

TripsForge is a travel-planning product built to help people move from inspiration to a practical itinerary. Share where you want to go, what matters to you, and the budget you're working with. TripsForge brings the planning experience together in one place.

**[Explore TripsForge →](https://www.tripsforge.com)**

[Website](https://www.tripsforge.com) · [Source code](https://github.com/Keshav-xb/TripsForge) · [Report an issue](https://github.com/Keshav-xb/TripsForge/issues)

</div>

---

## What we're building

Travel planning is fragmented across destination guides, maps, transport searches, and saved notes. TripsForge is being developed around a simpler idea: **plan the journey around the traveler, not around disconnected search results.**

The product combines destination discovery and itinerary planning with map-based location context and route information. The goal is to make a trip easier to understand, shape, and refine before you leave.

## Product capabilities

- **Personalized trip planning** — shape an itinerary around destination, preferences, duration, and budget.
- **Destination discovery** — explore places and get inspiration for where to go.
- **Map-based context** — view locations and nearby points of interest in their geographic context.
- **Route previews** — inspect route estimates for supported journeys.
- **Trip planning experience** — bring trip ideas and itinerary decisions into a focused workflow.

TripsForge is actively evolving. Availability and coverage vary by feature, destination, and data provider.

## Technology

TripsForge is built with a modern TypeScript web stack:

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| UI | Tailwind CSS, Radix UI |
| API | tRPC, Node.js |
| Data and authentication | Supabase |
| Maps | Leaflet, OpenStreetMap |
| Geocoding | Photon |
| Route estimates | OSRM |
| Nearby places | Overpass API |
| Deployment | Vercel |

## How geographic data works

The current map and location experience uses community-powered services:

- **OpenStreetMap** provides map data and tiles.
- **Photon** supports location search and geocoding.
- **OSRM** provides route estimates.
- **Overpass API** helps discover nearby points of interest.

These services have their own coverage, rate limits, and availability. Route previews and nearby-place results are estimates or discovery data, not guaranteed live transport schedules, confirmed bookings, or commercial inventory. OpenStreetMap data is © OpenStreetMap contributors.

## Run locally

### Prerequisites

- Node.js
- pnpm

### Setup

```bash
git clone https://github.com/Keshav-xb/TripsForge.git
cd TripsForge
pnpm install
pnpm dev
```

The development server starts using the local Express application.

### Useful commands

```bash
pnpm dev          # Start local development
pnpm check        # Type-check the project
pnpm test         # Run the test suite
pnpm build        # Build the frontend and standalone server
pnpm build:vercel # Build the Vercel frontend
```

## Deployment architecture

TripsForge uses different entry points for local development and Vercel:

- Vercel builds the Vite frontend into `dist/public`.
- The tRPC serverless handler is located at `api/trpc/[trpc].ts` and serves requests under `/api/trpc/*`.
- The Express application in `server/_core/index.ts` is used for local development and standalone Node deployment.

Deployment configuration lives in `vercel.json`.

## Configuration and security

Some integrations require environment variables or provider configuration.

- Follow [Supabase setup](./SUPABASE_SETUP.md) for authentication and database configuration.
- Keep private API keys and service-role credentials on the server.
- Do not expose secrets through `VITE_*` variables. Vite variables are bundled into the client and are publicly readable.
- Protect Supabase data with appropriate Row Level Security policies.
- Configure provider credentials only for features that require them.

## Project status

TripsForge is an early-stage product under active development. The live application is available at [tripsforge.com](https://www.tripsforge.com). Features, integrations, and geographic coverage may change as the product develops.

## Contributing

Bug reports, thoughtful feature requests, and code contributions are welcome.

1. Open an [issue](https://github.com/Keshav-xb/TripsForge/issues) to describe a bug or proposed change.
2. For code changes, create a focused branch and submit a pull request.
3. Include relevant test coverage and describe how the change was verified.

## Acknowledgements

TripsForge builds on open-source software and community geographic data, including React, Vite, Tailwind CSS, Leaflet, OpenStreetMap, Photon, OSRM, and Overpass.

---

<div align="center">

**TripsForge** · Make the journey make sense.

[tripsforge.com](https://www.tripsforge.com)

</div>
