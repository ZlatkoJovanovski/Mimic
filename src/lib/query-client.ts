import { QueryClient } from '@tanstack/react-query';

/** App-wide query client. Everything is local SQLite, so no retries and no focus refetching. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 0, refetchOnWindowFocus: false, staleTime: 0 },
      mutations: { retry: 0 },
    },
  });
}

export const queryClient = createQueryClient();
