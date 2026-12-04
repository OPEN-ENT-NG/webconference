import { ERROR_CODE } from '@edifice.io/client';
import { useMutation } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { wrapper } from '~/mocks/render';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import { useGetRooms } from '~/services/queries/rooms.queries';

const replace = vi.fn();

beforeEach(() => {
  replace.mockReset();
  // jsdom's location cannot be spied on: its methods are not configurable.
  const { href, origin, protocol, host, hostname, port, pathname } =
    window.location;
  vi.stubGlobal('location', {
    href,
    origin,
    protocol,
    host,
    hostname,
    port,
    pathname,
    search: '',
    hash: '',
    replace,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Providers', () => {
  test('sends a user whose session expired to the login page', async () => {
    // Without a session, the ENT redirects the request to its login page.
    server.use(
      http.get('/auth/oauth2/userinfo', () =>
        HttpResponse.html('<html><body>Connexion</body></html>'),
      ),
    );

    renderHook(() => null, { wrapper });

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/auth/login'));
  });

  test('sends the user to the login page when an action finds him logged out', async () => {
    const { result } = renderHook(
      () =>
        useMutation({
          mutationFn: () => Promise.reject(ERROR_CODE.NOT_LOGGED_IN),
        }),
      { wrapper },
    );

    act(() => result.current.mutate());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(replace).toHaveBeenCalledWith('/auth/login');
  });

  test('keeps the user on the page when a request fails for another reason', async () => {
    server.use(
      http.get(
        `${baseURL}/rooms`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );

    const { result } = renderHook(() => useGetRooms(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(replace).not.toHaveBeenCalled();
  });
});
