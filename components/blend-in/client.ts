'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Action, RoomView } from '@/lib/blend-in/engine';

const API = '/api/blend-in';
const POLL_MS = 1500;
const tokenKey = (code: string) => `blend-in:${code}`;
const NAME_KEY = 'blend-in:name';

export class ApiError extends Error {}

async function call<T>(url: string, token: string | null, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { 'x-player-token': token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('offline');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new ApiError(data?.error ?? 'other');
  return data as T;
}

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* no storage: the seat lasts as long as the page stays open */
  }
};

const never = () => () => {};
/** A value only the browser knows, without a hydration mismatch. */
export function useBrowserValue<T extends string | null>(get: () => T, server: T): T {
  return useSyncExternalStore(never, get, () => server);
}
export const savedName = () => read(NAME_KEY) ?? '';

export async function createRoom(name: string, lang: string): Promise<string> {
  const { code, token } = await call<{ code: string; token: string }>(API, null, { name, lang });
  write(tokenKey(code), token);
  write(NAME_KEY, name);
  return code;
}

export function useRoom(code: string) {
  const [view, setView] = useState<RoomView | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'offline' | 'gone'>('loading');
  const token = useRef<string | null>(null);

  // Answers can arrive out of order; an older one never replaces a newer one. The same version
  // is applied only if it changes who "you" are (just joined, or came back).
  const show = useCallback((next: RoomView) => {
    setView((v) => (v && (next.version < v.version || (next.version === v.version && next.you?.id === v.you?.id)) ? v : next));
    setStatus('ok');
  }, []);

  useEffect(() => {
    token.current ??= read(tokenKey(code));
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      clearTimeout(timer);
      if (document.visibilityState === 'visible') {
        const asked = token.current;
        try {
          const next = await call<RoomView>(`${API}/${code}`, asked);
          // Skip an answer asked for before joining, once we've joined.
          if (!stopped && asked === token.current) show(next);
        } catch (e) {
          if (stopped) return;
          if ((e as Error).message === 'no_room') {
            setStatus('gone');
            return;
          }
          setStatus('offline');
        }
      }
      if (!stopped) {
        clearTimeout(timer);
        timer = setTimeout(poll, POLL_MS);
      }
    };
    const wake = () => document.visibilityState === 'visible' && poll();
    poll();
    document.addEventListener('visibilitychange', wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [code, show]);

  const send = useCallback(
    async (action: Action) => show((await call<{ view: RoomView }>(`${API}/${code}`, token.current, action)).view),
    [code, show],
  );

  const join = useCallback(
    async (name: string) => {
      const res = await call<{ token: string; view: RoomView }>(`${API}/${code}`, null, { type: 'join', name });
      token.current = res.token;
      write(tokenKey(code), res.token);
      write(NAME_KEY, name);
      show(res.view);
    },
    [code, show],
  );

  return { view, status, send, join };
}
