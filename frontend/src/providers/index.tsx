import { ERROR_CODE } from '@edifice.io/client';
import { EdificeClientProvider } from '@edifice.io/react';
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ReactNode } from 'react';

const redirectWhenLoggedOut = (error: unknown) => {
  // odeServices rejects with the response payload, not an Error instance.
  if (typeof error === 'string' && error === ERROR_CODE.NOT_LOGGED_IN) {
    window.location.replace('/auth/login');
  }
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: redirectWhenLoggedOut }),
  mutationCache: new MutationCache({ onError: redirectWhenLoggedOut }),
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 2,
    },
  },
});

export const Providers = ({ children }: { children: ReactNode }) => {
  return (
    <QueryClientProvider client={queryClient}>
      <EdificeClientProvider
        params={{
          app: 'webconference',
        }}
      >
        {children}
      </EdificeClientProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
};
