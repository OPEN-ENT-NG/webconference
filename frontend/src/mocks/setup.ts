import '@testing-library/jest-dom/vitest';
import { odeServices } from '@edifice.io/client';
import { useToast } from '@edifice.io/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import webconferenceFr from '../../../backend/src/main/resources/i18n/fr.json';
import i18n from '~/i18n';
import { queryClient } from '~/providers';
import { server } from './server';

// i18next-http-backend loads through fetch, which cannot resolve relative URLs under Node.
i18n.addResourceBundle('fr', 'webconference', webconferenceFr);

// jsdom has no matchMedia: width queries are answered from the jsdom window width (1024px).
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => {
    const minWidth = /min-width:\s*(\d+)px/.exec(query);
    return {
      matches: !!minWidth && window.innerWidth >= Number(minWidth[1]),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    };
  },
});

beforeAll(() =>
  server.listen({
    onUnhandledRequest: 'bypass',
  }),
);
afterEach(() => {
  server.resetHandlers();
  queryClient.clear();
  // odeServices caches the session user, which tests override per case.
  odeServices.cache().clearCache();
  // Toasts live in a global store and would show up in the next test. Without an id,
  // react-hot-toast removes them all, though the framework types the id as required.
  useToast().remove(undefined as unknown as string);
});
afterAll(() => server.close());
