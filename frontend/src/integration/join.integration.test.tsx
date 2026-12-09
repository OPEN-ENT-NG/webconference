import { act, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { mockJoinUrl } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import { JOIN_POLL_DELAY_MS } from '~/services/queries/rooms.queries';
import { stubLocationReplace } from './browser';
import {
  ASYNC_TIMEOUT,
  findRoomDetails,
  mockUserInfoResponse,
  renderApp,
} from './renderApp';
import { recordApiRequests } from './roomsApi';

const JOIN_URL = '/webconference/join/room-1';
const STATUS_PATH = '/webconference/rooms/room-1/join/status';

const countStatusChecks = (requests: { path: string }[]) =>
  requests.filter(({ path }) => path === STATUS_PATH).length;

const mockJoinStatus = (isOpened: () => boolean) =>
  server.use(
    http.get(`${baseURL}/rooms/:id/join/status`, () =>
      HttpResponse.json({ opened: isOpened() }),
    ),
  );

describe('Joining a room from its link', () => {
  test('joins the room with a POST and opens the meeting in place of the page', async () => {
    const replace = stubLocationReplace();
    const requests = recordApiRequests();
    renderApp('/join/room-1');

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith(mockJoinUrl), {
      timeout: ASYNC_TIMEOUT,
    });
    expect(replace).toHaveBeenCalledTimes(1);
    expect(
      requests.filter(
        ({ path }) => path === '/webconference/rooms/room-1/join',
      ),
    ).toEqual([
      { method: 'POST', path: '/webconference/rooms/room-1/join', body: {} },
    ]);
  });

  test('offers to try again when the room cannot be joined', async () => {
    const replace = stubLocationReplace();
    server.use(
      http.post(
        `${baseURL}/rooms/:id/join`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user } = renderApp('/join/room-1');

    expect(
      await screen.findByText(
        "La salle n'a pas pu être rejointe. Veuillez réessayer.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: "Fil d'Ariane" }),
    ).toHaveTextContent('Visioconférence');

    server.use(
      http.post(`${baseURL}/rooms/:id/join`, () =>
        HttpResponse.json({ url: '/webconference/join/room-1/waiting' }),
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    await vi.waitFor(
      () =>
        expect(replace).toHaveBeenCalledWith(
          '/webconference/join/room-1/waiting',
        ),
      { timeout: ASYNC_TIMEOUT },
    );
  });
});

describe('Waiting for a room to open', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('explains that the room is not open yet, in a window without room management', async () => {
    const requests = recordApiRequests();
    renderApp('/join/room-1/waiting');

    expect(
      await screen.findByRole('heading', {
        name: "La salle n'est pas encore ouverte",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      "L'organisateur n'a pas encore démarré la séance. Gardez cette page ouverte : vous rejoindrez la séance dès son ouverture.",
    );
    expect(
      screen.getByRole('navigation', { name: "Fil d'Ariane" }),
    ).toHaveTextContent('Visioconférence');
    expect(
      screen.queryByRole('button', { name: 'Créer une salle' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('list', { name: /^Mes salles/ }),
    ).not.toBeInTheDocument();
    expect(requests.map(({ path }) => path)).not.toContain(
      '/webconference/rooms',
    );
  });

  test('joins the room as soon as its session opens', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const replace = stubLocationReplace();
    const requests = recordApiRequests();
    let isOpened = false;
    mockJoinStatus(() => isOpened);
    renderApp('/join/room-1/waiting');

    await screen.findByRole('button', { name: 'Actualiser' });
    await vi.waitFor(() => expect(countStatusChecks(requests)).toBe(1), {
      timeout: ASYNC_TIMEOUT,
    });
    await act(() => vi.advanceTimersByTimeAsync(JOIN_POLL_DELAY_MS));
    await vi.waitFor(() => expect(countStatusChecks(requests)).toBe(2), {
      timeout: ASYNC_TIMEOUT,
    });
    expect(replace).not.toHaveBeenCalled();

    isOpened = true;
    await act(() => vi.advanceTimersByTimeAsync(JOIN_POLL_DELAY_MS));

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith(JOIN_URL), {
      timeout: ASYNC_TIMEOUT,
    });
    expect(replace).toHaveBeenCalledTimes(1);
  });

  test('joins the room again on demand', async () => {
    const replace = stubLocationReplace();
    const { user } = renderApp('/join/room-1/waiting');

    await user.click(await screen.findByRole('button', { name: 'Actualiser' }));

    expect(replace).toHaveBeenCalledWith(JOIN_URL);
  });

  test('stops polling and offers to retry when the room cannot be checked', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const replace = stubLocationReplace();
    const requests = recordApiRequests();
    server.use(
      http.get(
        `${baseURL}/rooms/:id/join/status`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    renderApp('/join/room-1/waiting');

    expect(
      await screen.findByText(
        "L'ouverture de la salle n'a pas pu être vérifiée. Cliquez sur Actualiser pour réessayer.",
      ),
    ).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(JOIN_POLL_DELAY_MS * 2));

    expect(countStatusChecks(requests)).toBe(1);
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('Join errors', () => {
  test('explains that the school cannot host more users', async () => {
    renderApp('/join/room-1/error/tooManyUsers');

    expect(
      await screen.findByRole('heading', {
        name: "Oups ! Votre établissement ne peut accueillir plus d'utilisateurs.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Il semblerait que trop d'utilisateurs soient connectés en simultané. Essayez de revenir plus tard.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('explains that the school cannot host more rooms', async () => {
    renderApp('/join/room-1/error/tooManySessions');

    expect(
      await screen.findByRole('heading', {
        name: 'Oups ! Votre établissement ne peut accueillir plus de salles.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Il semblerait que trop de salles soient ouvertes en simultané. Essayez de revenir plus tard.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('lists the open rooms of the school with a link to write to their organisers', async () => {
    const requests = recordApiRequests();
    renderApp('/join/room-1/error/tooManySessionsPerStructure');

    expect(
      await screen.findByRole('heading', {
        name: 'Trop de séances ouvertes dans votre établissement',
      }),
    ).toBeInTheDocument();
    const openedRooms = await screen.findByRole('region', {
      name: 'Salle(s) ouverte(s)',
      busy: false,
    });
    const [header, ...rows] = within(openedRooms).getAllByRole('row');
    expect(
      within(header)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Organisateur', 'Salle', 'Envoyer un message']);
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole('cell')
          .slice(0, 2)
          .map((cell) => cell.textContent),
      ),
    ).toEqual([
      ['Marie Durand', 'Cours de maths'],
      ['Paul Martin', 'Conseil de classe'],
    ]);
    expect(
      within(rows[0]).getByRole('link', { name: 'Écrire à Marie Durand' }),
    ).toHaveAttribute(
      'href',
      '/conversation/conversation#/write-mail/e5f6g7h8/User',
    );
    expect(
      within(rows[1]).getByRole('link', { name: 'Écrire à Paul Martin' }),
    ).toHaveAttribute(
      'href',
      '/conversation/conversation#/write-mail/i9j0k1l2/User',
    );
    expect(requests).toContainEqual({
      method: 'GET',
      path: '/webconference/rooms/room-1/structure/opened-rooms',
    });
  });

  test('lists the open rooms without links for a user without the messaging app', async () => {
    mockUserInfoResponse({ authorizedActions: [] });
    renderApp('/join/room-1/error/tooManySessionsPerStructure');

    const openedRooms = await screen.findByRole('region', {
      name: 'Salle(s) ouverte(s)',
      busy: false,
    });
    expect(within(openedRooms).getByText('Paul Martin')).toBeInTheDocument();
    expect(within(openedRooms).queryByRole('link')).not.toBeInTheDocument();
    expect(
      within(openedRooms).queryByRole('columnheader', {
        name: 'Envoyer un message',
      }),
    ).not.toBeInTheDocument();
  });

  test('shows the error page for an unknown code and leads back to the rooms', async () => {
    // The router logs the 404 the loader throws.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    const { user } = renderApp('/join/room-1/error/unknownCode');

    // The common bundle is not loaded in the tests: its keys show as they are.
    expect(
      await screen.findByRole('heading', { name: 'oops' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'back' }));

    expect(await findRoomDetails('Conseil de classe')).toBeInTheDocument();
  });
});
