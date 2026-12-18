import {useEffect, useState} from 'react';

let cachedOffsetMs = 0;
let lastSyncedAtMs = 0;

export async function syncServerTime(): Promise<number> {
  try {
    const t0 = Date.now();
    const resp = await fetch('/api/server-time', {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!resp.ok) return cachedOffsetMs;
    const t1 = Date.now();
    const data = (await resp.json()) as {serverTimeMs?: number};
    if (typeof data.serverTimeMs === 'number') {
      const estimatedClientMid = Math.round((t0 + t1) / 2);
      cachedOffsetMs = data.serverTimeMs - estimatedClientMid;
      lastSyncedAtMs = t1;
    }
  } catch {
    // Offline fallback keeps last known offset
  }
  return cachedOffsetMs;
}

export function getTrustedNowMs(): number {
  return Date.now() + cachedOffsetMs;
}

export function getServerTimeMeta(): {offsetMs: number; lastSyncedAtMs: number} {
  return {offsetMs: cachedOffsetMs, lastSyncedAtMs};
}

export function formatCountdown(remainingMs: number): string {
  const clamped = Math.max(0, remainingMs);
  const totalSeconds = Math.floor(clamped / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  return `${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}

export function useTrustedClock(intervalMs = 1000): number {
  const [nowMs, setNowMs] = useState<number>(() => getTrustedNowMs());

  useEffect(() => {
    let active = true;
    void syncServerTime().then(() => {
      if (active) setNowMs(getTrustedNowMs());
    });
    const timer = window.setInterval(() => {
      if (active) setNowMs(getTrustedNowMs());
    }, intervalMs);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [intervalMs]);

  return nowMs;
}
