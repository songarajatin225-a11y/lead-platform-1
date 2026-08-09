'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Data loading for the static build.
 *
 * Server components fetched on the server and re-ran on `router.refresh()`.
 * With no server, pages fetch here instead and call `reload()` after a
 * mutation — the same round trip, moved to the browser.
 *
 * The generation counter guards against a slow first request resolving after
 * a faster second one and overwriting newer data, which is easy to hit when a
 * booth phone drops from wifi to mobile mid-request.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const generation = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    const run = ++generation.current;
    setLoading(true);

    fnRef
      .current()
      .then((result) => {
        if (generation.current !== run) return;
        setData(result);
        setError(null);
      })
      .catch((err: unknown) => {
        if (generation.current !== run) return;
        setError(err instanceof Error ? err.message : 'Could not load this data.');
      })
      .finally(() => {
        if (generation.current === run) setLoading(false);
      });

    return () => {
      // Marks any in-flight request stale so a late resolution is ignored.
      // Captured locally because the ref object, not its value, is what must
      // be read at cleanup time.
      const counter = generation;
      counter.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { data, loading, error, reload };
}
