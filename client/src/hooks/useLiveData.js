import { useCallback, useEffect, useState } from 'react';
import { cache } from '../utils/cache';

const REFRESH_MS = 30_000;

/**
 * Shared loader for screens that all three phones edit (ખરીદી, હિસાબ):
 * - shows the copy saved on this device straight away, then the fresh one;
 * - refreshes when the app comes back to the screen and every 30 seconds;
 * - keeps the saved copy in step with every change.
 * If a refresh fails while data is on screen, status stays 'ready' and `error` is set.
 */
export function useLiveData(cacheKey, fetcher, empty) {
  const [saved] = useState(() => cache.get(cacheKey));
  const [data, setData] = useState(() => saved?.data || empty);
  const [status, setStatus] = useState(saved ? 'ready' : 'loading'); // loading | ready | error
  const [error, setError] = useState(null);

  useEffect(() => {
    if (status === 'ready') cache.set(cacheKey, data);
  }, [cacheKey, data, status]);

  const refresh = useCallback(async () => {
    try {
      setData(await fetcher());
      setStatus('ready');
      setError(null);
    } catch (err) {
      setError(err);
      setStatus((s) => (s === 'ready' ? s : 'error'));
    }
    // fetcher is a stable API function
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    refresh();
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(onVisible, REFRESH_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(timer);
    };
  }, [refresh]);

  return { data, setData, status, error, refresh };
}
