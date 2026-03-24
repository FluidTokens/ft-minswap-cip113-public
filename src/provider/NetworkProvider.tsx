'use client';

import React, { useState } from 'react';
import {
  QueryCache,
  QueryClient,
  MutationCache,
  QueryClientProvider,
} from '@tanstack/react-query';

type Props = {
  children: React.ReactNode;
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 2,
    },
  },
  queryCache: new QueryCache({}),
  mutationCache: new MutationCache({}),
});

function NetworkProvider({ children }: Props) {
  // usa lo useState per non ricreare client ogni render
  const [queryClientState] = useState(() => queryClient);

  return (
    <QueryClientProvider client={queryClientState}>
      {children}
    </QueryClientProvider>
  );
}

export default NetworkProvider;
