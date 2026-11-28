# Atlas demo (browser-only port)

The Atlas trip planner from its own repository (`TakinaHua/Atlas`), running in the portfolio
without a server. It is served at `/demos/atlas/planner/` and shown in the Atlas project book.

Ported from Atlas commit `b2f126d` (2026-11-28).

## What is copied unchanged

- `app/*.css`, `app/page.tsx`, `components/`, `lib/` from Atlas's `frontend/`, except as listed
  below. `lib/preview-store.ts` is left out because Atlas no longer uses it.
- `server/` holds Atlas's `backend/src` modules: `dijkstra`, `provider-cache`, `place-search`,
  `routing`, `destination-photos`, `destinations`, `walking-demo`, `itineraries` and `models`.
- Images go to `public/images/` (the paths the frontend expects).

## What changed

- `main.tsx` stands in for Next's `app/layout.tsx`. `demos/atlas/planner/index.html` makes the
  React root `display: contents`, because Next renders straight into `body`.
- `components/JourneyStudio.tsx`: `React.lazy` with `Suspense` replaces `next/dynamic`.
- `app/page.tsx`: the Atlas brand links to `./` (the planner's start), not `/` (the portfolio).
- `server/browser-api.ts` replaces Express (`backend/src/app.ts`). It answers the frontend's
  `fetch('/api/…')` calls in the browser, with the same responses and error shapes.
- `server/store.ts` replaces the SQLite `TripStore` with the same interface over
  `localStorage` (`portfolio.atlas.trips.v1`).
- `server/itineraries.ts`: the Express router became a plain function.
- `place-search`, `routing`, `destination-photos`: no `process.env` and no `User-Agent`
  header (browsers can't send one). Wikimedia requests add `origin=*` for cross-origin access.
- `destinations`, `walking-demo`: the JSON is imported and bundled instead of read from disk.
- `server/assets/us-destinations.json` is a subset of Atlas's catalog: the 50 states and DC,
  the state capitals, and places with a population of at least 10,000 (4,391 of 21,079).
  Cities drop their alternate names. It is derived from GeoNames (CC BY 4.0).
- `tsconfig.atlas.json` checks this folder with Atlas's own compiler settings.

## What visitors' browsers contact

Trips stay in the visitor's browser. Place search goes to Photon (komoot), driving routes to
the public OSRM server, and photos to Wikipedia and Wikimedia Commons, directly from the browser,
the same services Atlas's server calls. Map tiles come from OpenStreetMap. The Pittsburgh
walking path is computed locally with Atlas's Dijkstra.

## Refreshing from Atlas

Copy the files above again from the Atlas repository, then re-apply the changes listed here.
