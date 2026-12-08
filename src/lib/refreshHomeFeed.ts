import type { InfiniteData, QueryClient } from '@tanstack/react-query';

/** Reset pagination only for the current feed, preserving its first page while fetching. */
export async function refreshHomeFeed(client: QueryClient, userId: string | null) {
  const queryKey = ['feed-posts', userId];
  await client.cancelQueries({ queryKey, exact: true });
  client.setQueryData<InfiniteData<unknown>>(queryKey, old => old?.pages.length ? {
    ...old, pages: old.pages.slice(0, 1), pageParams: old.pageParams.slice(0, 1),
  } : old);
  await Promise.all([
    client.invalidateQueries({ queryKey, exact: true }),
    client.invalidateQueries({ queryKey: ['highlighted-posts'] }),
  ]);
}
