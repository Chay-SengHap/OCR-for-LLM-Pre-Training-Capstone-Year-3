import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Shared IntersectionObserver hook for sidebar infinite scroll with rapid-scroll
 * throttling and a consecutive auto-load cap.
 */
export function useInfiniteScroll({
  enabled = true,
  canLoadMore = false,
  loading = false,
  loadingMore = false,
  onLoadMore,
  throttleMs = 700,
  maxAutoLoads = 4,
  rootMargin = '100px',
  threshold = 0.1,
}) {
  const [autoFetchCount, setAutoFetchCount] = useState(0);
  const sentinelRef = useRef(null);
  const lastFetchTimeRef = useRef(0);
  const autoFetchCountRef = useRef(0);

  const resetAutoFetch = useCallback(() => {
    autoFetchCountRef.current = 0;
    setAutoFetchCount(0);
  }, []);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!enabled || !sentinel || !canLoadMore || loadingMore || loading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const now = Date.now();
        if (now - lastFetchTimeRef.current < throttleMs) return;
        if (autoFetchCountRef.current >= maxAutoLoads) return;

        if (entries[0].isIntersecting && !loadingMore && !loading && canLoadMore) {
          lastFetchTimeRef.current = now;
          autoFetchCountRef.current += 1;
          setAutoFetchCount(autoFetchCountRef.current);
          onLoadMore?.();
        }
      },
      {
        root: null,
        rootMargin,
        threshold,
      }
    );

    observer.observe(sentinel);
    return () => {
      observer.unobserve(sentinel);
      observer.disconnect();
    };
  }, [enabled, canLoadMore, loadingMore, loading, onLoadMore, throttleMs, maxAutoLoads, rootMargin, threshold]);

  return {
    sentinelRef,
    autoFetchCount,
    resetAutoFetch,
  };
}
