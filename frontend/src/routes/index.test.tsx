import type { router as createRouter } from './index';

// The base path is read when the module loads: each case imports a fresh copy under its mode.
const importRoutes = async (isProduction: boolean) => {
  vi.stubEnv('PROD', isProduction);
  vi.resetModules();
  return import('./index');
};

const matchedPaths = async (router: ReturnType<typeof createRouter>) => {
  // The join layout is loaded lazily before the route matches.
  await vi.waitFor(() => expect(router.state.initialized).toBe(true));
  return router.state.matches.map(({ route }) => route.path);
};

afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState(null, '', '/');
});

// Each case loads the whole route tree again, which can take seconds when the whole suite runs.
describe('router', { timeout: 15_000 }, () => {
  test('serves the pages at the root of the development server', async () => {
    window.history.replaceState(null, '', '/join/room-1/waiting');
    const { basename, router } = await importRoutes(false);

    const browserRouter = router();

    expect(basename).toBe('/');
    expect(await matchedPaths(browserRouter)).toEqual(['/join/:id', 'waiting']);
    browserRouter.dispose();
  });

  test('serves the pages under /webconference in production', async () => {
    window.history.replaceState(null, '', '/webconference/join/room-1/waiting');
    const { basename, router } = await importRoutes(true);

    const browserRouter = router();

    expect(basename).toBe('/webconference');
    expect(browserRouter.basename).toBe('/webconference');
    expect(await matchedPaths(browserRouter)).toEqual(['/join/:id', 'waiting']);
    browserRouter.dispose();
  });
});
