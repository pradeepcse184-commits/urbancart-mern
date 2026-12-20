import { useEffect, useRef } from 'react';

/** Calls `fn` every `ms` while the component is mounted (used for live order status updates). */
export function usePolling(fn, ms = 5000) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    const id = setInterval(() => saved.current(), ms);
    return () => clearInterval(id);
  }, [ms]);
}
