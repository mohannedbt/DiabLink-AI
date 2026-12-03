import {api} from './api';

/**
 * Rural-connectivity support: glucose readings entered with no signal are kept on the device and
 * synced when the connection returns. Each carries a clientId so the server saves it exactly once.
 */
type Pending = Parameters<typeof api.addReading>[0] & {clientId: string; measuredAt: string};
const KEY = 'diablink_pending_readings';

const read = (): Pending[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const write = (q: Pending[]) => localStorage.setItem(KEY, JSON.stringify(q));
export const pendingCount = () => read().length;

export const isNetworkError = (e: unknown) => e instanceof Error && e.message === 'Connexion au serveur impossible.';

/** Saves online if possible; otherwise queues. Returns whether it was queued. */
export async function saveReading(b: Omit<Pending, 'clientId' | 'measuredAt'> & {measuredAt?: string}) {
  const item: Pending = {...b, measuredAt: b.measuredAt ?? new Date().toISOString(), clientId: crypto.randomUUID()};
  try {
    return {queued: false as const, reading: (await api.addReading(item)).reading};
  } catch (e) {
    if (!isNetworkError(e)) throw e; // validation errors must reach the user
    write([...read(), item]);
    return {queued: true as const, reading: null};
  }
}

let syncing = false;
/** Returns how many were synced. Stops at the first network failure; drops items the server rejects. */
export async function syncPending(): Promise<number> {
  if (syncing) return 0;
  syncing = true;
  let done = 0;
  try {
    for (const item of read()) {
      try {
        await api.addReading(item);
      } catch (e) {
        if (isNetworkError(e)) break;
        // 4xx (e.g. 401 expired session): keep on 401, drop genuinely invalid items
        if (e instanceof Error && /authentification|session/i.test(e.message)) break;
      }
      write(read().filter((p) => p.clientId !== item.clientId));
      done++;
    }
  } finally {
    syncing = false;
  }
  return done;
}
