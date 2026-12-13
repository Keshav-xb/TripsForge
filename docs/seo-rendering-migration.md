# Public SEO rendering audit and SSR migration path

## Current architecture

TripsForge is a Vite + React + TypeScript single-page application. The client is rooted at client/, uses Wouter for routing, Tailwind CSS v4 for styling, and a Vercel rewrite sends application paths to /index.html. Supabase authentication and saved-trip flows are initialized in the client app shell. Route catalogue data is defined in client/src/lib/routeData.ts; journal entries are defined in client/src/pages/Blog.tsx; city handbook search is implemented by client/src/pages/TravelGuides.tsx.

## Crawlability finding

The initial HTML document contains homepage metadata only. Other page metadata is updated in React effects via setPageSEO after JavaScript executes. This is client-side metadata, not server rendering or static prerendering. Google can render JavaScript, but initial HTML consumers and some crawlers will not receive each route's unique title, description, canonical and social metadata. This deployment must not be described as SSR/SSG or fully prerendered.

## Recommended migration

1. Preserve the existing Supabase browser client, auth hooks, TripProvider, saved-trip persistence functions and database schema. Do not move service-role credentials into browser code.
2. Introduce server rendering in a dedicated migration branch, preferably a Vite-compatible SSR setup first or a controlled Next.js App Router migration if the team accepts the larger routing change.
3. Build a route manifest from the existing route catalogue and journal content. Render public pages at request/build time with unique title, description, canonical URL, Open Graph and Twitter metadata in the initial HTML.
4. Keep /planner, /journey, /itinerary, /account, /my-account, /trips, /trip/:shareCode and /admin user-specific and noindex. Preserve current Supabase redirects and browser session handling.
5. Add static/cached /guides/:citySlug only after a curated city handbook dataset exists. Every page must have verified editorial content, source attribution and a stable canonical URL. Add TouristDestination JSON-LD from that dataset, not arbitrary search input.
6. Generate the sitemap from the same route manifest during build. Do not list route or blog slugs that are not actual independently addressable pages.

## Current catalogue limits

The repository currently contains six curated route records in SAMPLE_ROUTES, not 27. The journal has three article sections rendered as anchors on /blog, not three independent /blog/:slug routes. The sitemap therefore lists the six real route detail URLs and does not invent the remaining requested route or article URLs. City handbook detail routes are not yet implemented.

## Verification still required

A framework migration needs its own acceptance plan: compare authenticated Supabase sign-in/sign-out, saved-trip read/write, trip sharing, route detail rendering, metadata in raw HTML, canonical URLs, JSON-LD validation, robots and sitemap response headers, and mobile/desktop browser tests before changing production.