import { BackendModule } from 'i18next';
import { http, HttpResponse } from 'msw';
import { server } from '~/mocks/server';
import i18n from './i18n';

// i18next keeps a failed namespace failed: the backend is read directly instead of reloading it.
const readBundle = (namespace: string) => {
  const backend = i18n.services.backendConnector.backend as BackendModule;
  return new Promise((resolve, reject) =>
    backend.read('fr', namespace, (error, data) =>
      error ? reject(new Error(String(error))) : resolve(data),
    ),
  );
};

beforeEach(() => {
  // Node's fetch rejects relative URLs: they are resolved against the page, as a browser does.
  const fetchFromPage = globalThis.fetch;
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) =>
    fetchFromPage(new URL(input, window.location.origin), init),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('i18n', () => {
  test('loads the common texts from /i18n and the texts of an application from its own route', async () => {
    const requestedPaths: string[] = [];
    const recordPath = (request: Request) =>
      requestedPaths.push(new URL(request.url).pathname);
    server.use(
      http.get('/i18n', ({ request }) => {
        recordPath(request);
        return HttpResponse.json({ oops: 'Oups !' });
      }),
      http.get('/explorer/i18n', ({ request }) => {
        recordPath(request);
        return HttpResponse.json({ 'explorer.title': 'Explorateur' });
      }),
    );

    await expect(readBundle('common')).resolves.toStrictEqual({
      oops: 'Oups !',
    });
    await expect(readBundle('explorer')).resolves.toStrictEqual({
      'explorer.title': 'Explorateur',
    });
    expect(requestedPaths).toEqual(['/i18n', '/explorer/i18n']);
  });

  test('translates with the texts of a loaded application', async () => {
    server.use(
      http.get('/audience/i18n', () =>
        HttpResponse.json({ 'audience.reaction': 'Réaction de [[name]]' }),
      ),
    );

    await i18n.loadNamespaces('audience');

    expect(
      i18n.t('audience.reaction', { ns: 'audience', name: '<b>Marie</b>' }),
    ).toBe('Réaction de <b>Marie</b>');
  });
});
