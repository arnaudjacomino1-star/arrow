// File d'attente locale des séries notées sans réseau (stockée dans le téléphone).
import type { SetLog } from "@/lib/types";

const KEY = "arrow-pending-sets";
export type Pending = Record<string, { sessionId: string; logs: SetLog[]; at: number }>;

export function readPending(): Pending {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Pending;
  } catch {
    return {};
  }
}

export function writePending(p: Pending) {
  try {
    if (Object.keys(p).length) localStorage.setItem(KEY, JSON.stringify(p));
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event("arrow-pending"));
  } catch {
    /* stockage indisponible : on ignore */
  }
}

export function queueLogs(id: string, sessionId: string, logs: SetLog[]) {
  const p = readPending();
  p[id] = { sessionId, logs, at: Date.now() };
  writePending(p);
}

export function clearLogs(id: string) {
  const p = readPending();
  if (p[id]) {
    delete p[id];
    writePending(p);
  }
}
