import { useCallback, useEffect, useRef, useState } from "react";

interface PollState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  refresh: () => void;
}

interface PollOptions {
  // When it returns true for a thrown error, polling stops (e.g. a 404 that
  // won't resolve by retrying). The manual refresh still works.
  stopWhen?: (error: unknown) => boolean;
}

// usePoll runs an async fetcher immediately and every `intervalMs`, exposing a
// manual refresh. Errors are captured without discarding the last good data.
export function usePoll<T>(
  fetcher: () => Promise<T>,
  intervalMs = 5000,
  opts: PollOptions = {},
): PollState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const stopWhenRef = useRef(opts.stopWhen);
  stopWhenRef.current = opts.stopWhen;
  const intervalRef = useRef<ReturnType<typeof setInterval>>();

  const load = useCallback(async () => {
    try {
      const result = await fetcherRef.current();
      setData(result);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      if (stopWhenRef.current?.(e) && intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    intervalRef.current = setInterval(load, intervalMs);
    return () => clearInterval(intervalRef.current);
  }, [load, intervalMs]);

  return { data, error, loading, refresh: load };
}
