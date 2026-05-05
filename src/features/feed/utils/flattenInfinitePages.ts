export function flattenInfinitePages<T extends { results: unknown[] }>(
  pages: T[] | undefined
): T["results"][number][] {
  if (!pages?.length) return [];
  return pages.flatMap((page) => page.results);
}
