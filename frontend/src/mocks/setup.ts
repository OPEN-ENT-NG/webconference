import '@testing-library/jest-dom/vitest';
import { odeServices } from '@edifice.io/client';
import { useToast } from '@edifice.io/react';
import { cleanup, configure } from '@testing-library/react';
import { transferableAbortController } from 'node:util';
import { afterAll, afterEach, beforeAll } from 'vitest';
import i18n from '~/i18n';
import { queryClient } from '~/providers';
import { server } from './server';

// Since Node 24, Request only takes a Node AbortSignal, while jsdom replaces the global one:
// the router's navigation requests get a Node signal that follows the jsdom one.
// Vitest 4 bridges the two itself.
globalThis.Request = new Proxy(globalThis.Request, {
  construct(
    target,
    [input, init]: [RequestInfo | URL, RequestInit?],
    newTarget,
  ) {
    const signal = init?.signal;
    if (!signal) return Reflect.construct(target, [input, init], newTarget);
    const controller = transferableAbortController();
    if (signal.aborted) controller.abort(signal.reason);
    signal.addEventListener('abort', () => controller.abort(signal.reason));
    return Reflect.construct(
      target,
      [input, { ...init, signal: controller.signal }],
      newTarget,
    );
  },
});

// i18next-http-backend loads through fetch, which cannot resolve relative URLs under Node.
// A glob rather than an import: the Docker build only mounts frontend/, and tsc would
// fail to resolve a static import of the backend file there.
const [webconferenceFr] = Object.values(
  import.meta.glob<Record<string, string>>(
    '../../../backend/src/main/resources/i18n/fr.json',
    { eager: true, import: 'default' },
  ),
);
i18n.addResourceBundle('fr', 'webconference', webconferenceFr);

// The default 1s wait fails findBy queries on a loaded machine; passing tests do not wait longer.
configure({ asyncUtilTimeout: 3_000 });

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
  // Testing Library unmounts after this hook (after-hooks run in reverse order). Still mounted,
  // a query could refetch into the cleared cache from the default handlers, and hand those
  // rooms to the next test: the tree goes first.
  cleanup();
  server.resetHandlers();
  queryClient.clear();
  // odeServices caches the session user, which tests override per case.
  odeServices.cache().clearCache();
  // Toasts live in a global store and would show up in the next test. Without an id,
  // react-hot-toast removes them all, though the framework types the id as required.
  useToast().remove(undefined as unknown as string);
});
afterAll(() => server.close());
