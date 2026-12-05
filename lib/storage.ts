import type { Scan } from "./types";

/**
 * Recent scans, persisted in localStorage.
 *
 * Only the generated study sets and a tiny thumbnail are stored. The full
 * photos stay in memory, because five scans of three photos each would blow
 * past the ~5 MB localStorage quota.
 *
 * Exposed as an external store so React can read it with useSyncExternalStore
 * (no hydration mismatch, no setState-in-effect).
 */

const KEY = "snapstudy.recent.v1";
export const MAX_RECENT = 5;

const EMPTY: Scan[] = [];
const listeners = new Set<() => void>();
let cache: Scan[] | null = null;

function isScan(value: unknown): value is Scan {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.title === "string" &&
    typeof v.createdAt === "number" &&
    typeof v.results === "object" &&
    v.results !== null
  );
}

function read(): Scan[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    return parsed.filter(isScan).slice(0, MAX_RECENT);
  } catch {
    return EMPTY;
  }
}

function persist(scans: Scan[]): void {
  // Try the full list first; if the quota is hit, drop thumbnails, then the
  // oldest scans, until it fits.
  const attempts: Scan[][] = [
    scans,
    scans.map((s) => ({ ...s, thumb: undefined })),
  ];
  for (let keep = scans.length - 1; keep >= 1; keep--) {
    attempts.push(scans.slice(0, keep).map((s) => ({ ...s, thumb: undefined })));
  }

  for (const attempt of attempts) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(attempt));
      return;
    } catch {
      // Quota exceeded or storage disabled (private mode): try a smaller payload.
    }
  }
}

function commit(next: Scan[]): void {
  cache = next;
  persist(next);
  listeners.forEach((listener) => listener());
}

export const scanStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);

    // Keep several open tabs in sync.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== KEY) return;
      cache = read();
      listener();
    };
    window.addEventListener("storage", onStorage);

    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  },

  getSnapshot(): Scan[] {
    if (cache === null) cache = read();
    return cache;
  },

  getServerSnapshot(): Scan[] {
    return EMPTY;
  },

  /** Insert or update a scan and move it to the front. Keeps the newest five. */
  upsert(scan: Scan): void {
    const current = scanStore.getSnapshot();
    const next = [scan, ...current.filter((s) => s.id !== scan.id)].slice(0, MAX_RECENT);
    commit(next);
  },

  remove(id: string): void {
    commit(scanStore.getSnapshot().filter((s) => s.id !== id));
  },

  clear(): void {
    commit(EMPTY);
  },
};
