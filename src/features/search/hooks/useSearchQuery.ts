import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { searchApi } from "@/features/search/api/searchApi";
import type { SearchResultType } from "@/shared/types/api";

export function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

export function useSearchQuery(q: string, type: SearchResultType = "all") {
  const debounced = useDebouncedValue(q.trim(), 300);
  return useQuery({
    queryKey: ["search", debounced, type],
    queryFn: () => searchApi.search(debounced, type),
    enabled: debounced.length > 0,
  });
}
