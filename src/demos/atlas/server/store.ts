// Portfolio port of Atlas's backend/src/store.ts. The same TripStore interface keeps each trip as
// one JSON document, saved in this browser's localStorage instead of SQLite. A transaction works
// on a copy and saves it only if the action succeeds, so a failed change leaves nothing behind.
import type { Trip } from './models.js';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const STORAGE_KEY = 'portfolio.atlas.trips.v1';

export class TripStore {
  private trips: Trip[] = [];
  // Inside a transaction, changes collect here and are written once at the end.
  private draft: Trip[] | null = null;

  constructor() {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      if (Array.isArray(saved)) this.trips = saved as Trip[];
    } catch {
      // Storage can be unavailable (private windows, blocked site data): the demo still runs,
      // and trips last until the page is closed.
    }
  }
  private get rows() {
    return this.draft ?? this.trips;
  }
  private commit(rows: Trip[]) {
    if (this.draft) {
      this.draft = rows;
      return;
    }
    this.trips = rows;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
    } catch {
      // See the constructor: memory still holds the trips.
    }
  }
  list(): Trip[] {
    return structuredClone(this.rows);
  }
  get(id: string): Trip {
    const trip = this.rows.find((item) => item.id === id);
    if (!trip) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    return structuredClone(trip);
  }
  create(trip: Trip): Trip {
    if (this.rows.some((item) => item.id === trip.id))
      throw new ApiError(409, 'CONFLICT', 'A trip with this ID already exists.');
    this.commit([...this.rows, structuredClone(trip)]);
    return trip;
  }
  update<T>(id: string, change: (trip: Trip) => T): T {
    const trip = this.get(id);
    const result = change(trip);
    trip.updatedAt = new Date().toISOString();
    trip.revision = (trip.revision ?? 1) + 1;
    this.commit(this.rows.map((item) => (item.id === id ? trip : item)));
    return result;
  }
  delete(id: string): void {
    if (!this.rows.some((item) => item.id === id))
      throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    this.commit(this.rows.filter((item) => item.id !== id));
  }
  transaction<T>(action: () => T): T {
    this.draft = structuredClone(this.trips);
    try {
      const result = action();
      const rows = this.draft;
      this.draft = null;
      this.commit(rows);
      return result;
    } finally {
      this.draft = null;
    }
  }
}
