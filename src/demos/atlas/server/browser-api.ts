// Portfolio port: Atlas's Express API (backend/src/app.ts), answered inside the visitor's browser.
// The frontend's own fetch('/api/…') calls are routed here unchanged. Trips are kept in this
// browser; place search (Photon), driving routes (OSRM) and photos (Wikipedia and Wikimedia
// Commons) go straight from the browser to the same public services the server would call, and
// the Pittsburgh walking demo runs Atlas's own Dijkstra here. Each part loads on first use.
import { ZodError } from 'zod';
import { ApiError, TripStore } from './store.js';

type Reply = { status: number; body?: unknown };

let store: TripStore | undefined;
const services = {
  itineraries: () =>
    import('./itineraries.js').then(({ itineraryRouter }) =>
      itineraryRouter((store ??= new TripStore())),
    ),
  destinations: () => import('./destinations.js'),
  photos: () =>
    import('./destination-photos.js').then(({ createPhotoService }) => createPhotoService()),
  places: () =>
    import('./place-search.js').then(({ createPlaceSearch, placeQuery }) => ({
      search: createPlaceSearch(),
      placeQuery,
    })),
  routing: () => import('./routing.js').then(({ createRouting }) => createRouting()),
  walking: () => import('./walking-demo.js'),
};
// Each service is created once, like the server's, so its cache and request queue are shared.
const loaded = new Map<keyof typeof services, Promise<unknown>>();
function service<K extends keyof typeof services>(name: K) {
  if (!loaded.has(name)) loaded.set(name, services[name]());
  return loaded.get(name) as ReturnType<(typeof services)[K]>;
}

async function handle(method: string, url: URL, body: unknown): Promise<Reply> {
  const path = url.pathname.replace(/^.*?\/api(?=\/)/, '');
  const query = Object.fromEntries(url.searchParams);
  if (path === '/itineraries' || path.startsWith('/itineraries/')) {
    const router = await service('itineraries');
    return router(method, path.slice('/itineraries'.length) || '/', body);
  }
  if (method === 'GET' && path === '/destinations') {
    const q = query.q;
    if (typeof q !== 'string' || q.trim().length < 2 || q.length > 100)
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'Enter between 2 and 100 characters to search.',
      );
    const { searchDestinations } = await service('destinations');
    return {
      status: 200,
      body: { results: searchDestinations(q), attribution: 'GeoNames — CC BY 4.0' },
    };
  }
  if (method === 'GET' && path === '/destination-photo') {
    if (typeof query.id !== 'string' || !query.id || query.id.length > 100)
      throw new ApiError(400, 'VALIDATION_ERROR', 'Provide a destination ID.');
    const photos = await service('photos');
    return { status: 200, body: { photo: await photos.destinationPhoto(query.id) } };
  }
  if (method === 'GET' && path === '/places/search') {
    const { search, placeQuery } = await service('places');
    const results = await search(placeQuery.parse(query));
    return { status: 200, body: { results, attribution: '© OpenStreetMap contributors' } };
  }
  if (method === 'GET' && path === '/place-photo') {
    const [photos, { placePhotoQuery }] = await Promise.all([
      service('photos'),
      import('./destination-photos.js'),
    ]);
    return {
      status: 200,
      body: { photo: await photos.placePhoto(placePhotoQuery.parse(query)) },
    };
  }
  if (method === 'POST' && path === '/routes/walking-demo') {
    const { walkingDemo } = await service('walking');
    return { status: 200, body: walkingDemo(body) };
  }
  if (method === 'POST' && path === '/routes') {
    const [calculateRoute, { routeInput }] = await Promise.all([
      service('routing'),
      import('./routing.js'),
    ]);
    return { status: 200, body: await calculateRoute(routeInput.parse(body)) };
  }
  if (method === 'GET' && path === '/health') return { status: 200, body: { status: 'ok' } };
  throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found');
}

// The same error shapes as the server's error handler.
function failure(error: unknown): Reply {
  if (error instanceof ZodError)
    return {
      status: 400,
      body: {
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: error.issues },
      },
    };
  if (error instanceof ApiError)
    return { status: error.status, body: { error: { code: error.code, message: error.message } } };
  if (error instanceof SyntaxError)
    return { status: 400, body: { error: { code: 'INVALID_JSON', message: 'Malformed JSON body' } } };
  console.error(error);
  return {
    status: 500,
    body: { error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred' } },
  };
}

export function installBrowserApi() {
  const network = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin !== location.origin || !/\/api\//.test(url.pathname)) return network(input, init);
    request.signal.throwIfAborted();
    let reply: Reply;
    try {
      const text = request.method === 'GET' || request.method === 'HEAD' ? '' : await request.text();
      reply = await handle(request.method, url, text ? JSON.parse(text) : undefined);
    } catch (error) {
      reply = failure(error);
    }
    request.signal.throwIfAborted();
    return reply.body === undefined
      ? new Response(null, { status: reply.status })
      : new Response(JSON.stringify(reply.body), {
          status: reply.status,
          headers: { 'Content-Type': 'application/json' },
        });
  };
}
