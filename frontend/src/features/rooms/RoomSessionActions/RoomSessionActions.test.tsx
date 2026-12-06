import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { mockUserInfo } from '~/mocks/handlers';
import { renderWithRooms } from '~/mocks/render';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { MeetingInfo } from '~/models/room';
import { RoomsPage } from '~/routes/rooms/RoomsPage';
import { baseURL } from '~/services/api/rooms.service';

const mockRunning = (running: boolean) =>
  server.use(
    http.get(`${baseURL}/rooms/:id/running`, () =>
      HttpResponse.json({ running }),
    ),
  );

const renderPage = async (roomName: string) => {
  const user = userEvent.setup();
  renderWithRooms(<RoomsPage />);
  const list = await screen.findByRole('list', { name: /^Mes salles/ });
  await user.click(within(list).getByRole('button', { name: roomName }));
  return { user, details: screen.getByRole('region', { name: roomName }) };
};

type FakeJoinWindow = {
  opener: unknown;
  location: { href: string };
  close: () => void;
};

const openWindow = vi.spyOn(window, 'open');
let joinWindow: FakeJoinWindow;

beforeEach(() => {
  joinWindow = { opener: null, location: { href: '' }, close: vi.fn() };
  // The double only implements what the join flow uses of a window.
  openWindow.mockReset().mockReturnValue(joinWindow as unknown as Window);
});

afterAll(() => {
  openWindow.mockRestore();
});

describe('starting or joining a session', () => {
  test('starts a session in a new window and shows it as running', async () => {
    mockRunning(false);
    const { user, details } = await renderPage('Réunion parents-professeurs');

    await user.click(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    );

    await vi.waitFor(() =>
      expect(joinWindow.location.href).toBe('/webconference/join/room-2'),
    );
    expect(
      await within(details).findByText('Séance en cours'),
    ).toBeInTheDocument();
    expect(within(details).getByText('1 séance')).toBeInTheDocument();
    expect(
      within(details).getByText('Lancé par fake.user'),
    ).toBeInTheDocument();
    expect(
      within(details).getByRole('button', { name: 'Rejoindre' }),
    ).toBeInTheDocument();
  });

  test('names no opener when the session user has no username', async () => {
    mockRunning(false);
    server.use(
      http.get('/auth/oauth2/userinfo', () =>
        HttpResponse.json({ ...mockUserInfo, username: undefined }),
      ),
    );
    const { user, details } = await renderPage('Réunion parents-professeurs');

    await user.click(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    );

    expect(
      await within(details).findByText('Séance en cours'),
    ).toBeInTheDocument();
    expect(within(details).queryByText(/Lancé par/)).not.toBeInTheDocument();
  });

  test('warns that someone else already opened the room and reloads it', async () => {
    mockRunning(true);
    let listCalls = 0;
    server.use(
      http.get(`${baseURL}/rooms`, () => {
        listCalls += 1;
        return HttpResponse.json(mockRooms);
      }),
    );
    const { user, details } = await renderPage('Réunion parents-professeurs');

    await user.click(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    );

    expect(
      await screen.findByText(
        'Une session est déjà en cours pour la salle que vous souhaitez ouvrir.',
      ),
    ).toBeInTheDocument();
    expect(joinWindow.close).toHaveBeenCalled();
    expect(joinWindow.location.href).toBe('');
    await vi.waitFor(() => expect(listCalls).toBe(2), { timeout: 2000 });
  });

  test('closes the session window when the room cannot be checked', async () => {
    server.use(
      http.get(
        `${baseURL}/rooms/:id/running`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, details } = await renderPage('Réunion parents-professeurs');

    await user.click(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    );

    expect(
      await screen.findByText(
        "La séance n'a pas pu être démarrée. Veuillez réessayer.",
      ),
    ).toBeInTheDocument();
    expect(joinWindow.close).toHaveBeenCalled();
    expect(joinWindow.location.href).toBe('');
  });

  test('explains that the browser blocked the session window', async () => {
    openWindow.mockReturnValue(null);
    mockRunning(false);
    const { user, details } = await renderPage('Réunion parents-professeurs');

    await user.click(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    );

    expect(
      await screen.findByText(
        'Le navigateur a bloqué la fenêtre de la séance. Autorisez les fenêtres pour ce site, puis réessayez.',
      ),
    ).toBeInTheDocument();
    expect(within(details).getByText('Séance non lancée')).toBeInTheDocument();
  });

  test('joins the running session without counting a new one', async () => {
    mockRunning(true);
    const { user, details } = await renderPage('Conseil de classe');

    await user.click(
      within(details).getByRole('button', { name: 'Rejoindre' }),
    );

    await vi.waitFor(() =>
      expect(joinWindow.location.href).toBe('/webconference/join/room-1'),
    );
    expect(
      within(details).getByText("Salle d'attente activée · 3 séances"),
    ).toBeInTheDocument();
  });
});

describe('streaming', () => {
  test('starts then stops the stream of a running session', async () => {
    const streamCalls: string[] = [];
    server.use(
      http.get(`${baseURL}/rooms`, () =>
        HttpResponse.json([{ ...mockRooms[0], allow_streaming: true }]),
      ),
      http.post(`${baseURL}/rooms/:id/stream/:action`, ({ params }) => {
        streamCalls.push(params.action as string);
        return HttpResponse.json({});
      }),
    );
    const { user, details } = await renderPage('Conseil de classe');

    await user.click(
      within(details).getByRole('button', { name: 'Démarrer le streaming' }),
    );
    await user.click(
      await within(details).findByRole('button', {
        name: 'Arrêter le streaming',
      }),
    );

    expect(
      await within(details).findByRole('button', {
        name: 'Démarrer le streaming',
      }),
    ).toBeInTheDocument();
    expect(streamCalls).toEqual(['start', 'stop']);
  });
});

describe('streaming failures', () => {
  test('reports a stream that cannot be started and keeps offering it', async () => {
    server.use(
      http.get(`${baseURL}/rooms`, () =>
        HttpResponse.json([{ ...mockRooms[0], allow_streaming: true }]),
      ),
      http.post(
        `${baseURL}/rooms/:id/stream/start`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, details } = await renderPage('Conseil de classe');

    await user.click(
      within(details).getByRole('button', { name: 'Démarrer le streaming' }),
    );

    expect(
      await screen.findByText("Le stream n'a pas pu être lancé ou arrêté."),
    ).toBeInTheDocument();
    expect(
      within(details).getByRole('button', { name: 'Démarrer le streaming' }),
    ).toBeEnabled();
  });
});

describe('ending a session', () => {
  const mockMeetingInfo = (meetingInfo: MeetingInfo) =>
    server.use(
      http.get(`${baseURL}/rooms/:id/meetingInfo`, () =>
        HttpResponse.json(meetingInfo),
      ),
    );

  test.each([
    [
      '1',
      '1',
      '1 participant, dont 1 modérateur, est encore connecté. Terminer la séance le déconnectera.',
    ],
    [
      '4',
      '1',
      '4 participants, dont 1 modérateur, sont encore connectés. Terminer la séance les déconnectera tous.',
    ],
    [
      '5',
      '2',
      '5 participants, dont 2 modérateurs, sont encore connectés. Terminer la séance les déconnectera tous.',
    ],
  ])(
    'asks a confirmation for %s participant(s) and %s moderator(s)',
    async (participantCount, moderatorCount, message) => {
      mockMeetingInfo({ running: 'true', participantCount, moderatorCount });
      const { user, details } = await renderPage('Conseil de classe');

      await user.click(
        within(details).getByRole('button', { name: 'Terminer la séance' }),
      );

      const dialog = await screen.findByRole('dialog', {
        name: 'Terminer la séance ?',
      });
      expect(dialog).toHaveAccessibleDescription(message);
    },
  );

  test('ends the session once confirmed', async () => {
    let endedRoomId: string | undefined;
    server.use(
      http.post(`${baseURL}/rooms/:id/end`, ({ params }) => {
        endedRoomId = params.id as string;
        return new HttpResponse(null, { status: 204 });
      }),
      // The refetched list reflects the ended session.
      http.get(`${baseURL}/rooms`, () =>
        HttpResponse.json(
          endedRoomId
            ? [{ ...mockRooms[0], active_session: null, opener: null }]
            : mockRooms,
        ),
      ),
    );
    const { user, details } = await renderPage('Conseil de classe');

    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Terminer la séance' }),
    );

    await vi.waitFor(() => expect(endedRoomId).toBe('room-1'));
    expect(
      await within(details).findByText('Séance non lancée'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('La séance est terminée.'),
    ).toBeInTheDocument();
  });

  test('keeps its message while closing and gives the focus back to the end button', async () => {
    const { user, details } = await renderPage('Conseil de classe');
    const endButton = within(details).getByRole('button', {
      name: 'Terminer la séance',
    });

    await user.click(endButton);
    const dialog = await screen.findByRole('dialog', {
      name: 'Terminer la séance ?',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    expect(dialog).toHaveAccessibleDescription(
      '4 participants, dont 1 modérateur, sont encore connectés. Terminer la séance les déconnectera tous.',
    );
    expect(endButton).toHaveFocus();
    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  test('gives the focus to the start button once the session ended', async () => {
    let ended = false;
    server.use(
      http.post(`${baseURL}/rooms/:id/end`, () => {
        ended = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.get(`${baseURL}/rooms`, () =>
        HttpResponse.json(
          ended
            ? [{ ...mockRooms[0], active_session: null, opener: null }]
            : mockRooms,
        ),
      ),
    );
    const { user, details } = await renderPage('Conseil de classe');

    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Terminer la séance' }),
    );

    await vi.waitFor(() =>
      expect(
        within(details).getByRole('button', { name: 'Démarrer la séance' }),
      ).toHaveFocus(),
    );
  });

  test('reports a session that already ended', async () => {
    mockRunning(false);
    const { user, details } = await renderPage('Conseil de classe');

    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );

    expect(
      await screen.findByText('Cette salle est déjà fermée'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('reports a session that cannot be checked before ending it', async () => {
    server.use(
      http.get(
        `${baseURL}/rooms/:id/running`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, details } = await renderPage('Conseil de classe');

    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );

    expect(
      await screen.findByText(/Une erreur est survenue lors de la fermeture/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('ignores a confirmation clicked while the dialog closes', async () => {
    let endCalls = 0;
    server.use(
      http.post(`${baseURL}/rooms/:id/end`, () => {
        endCalls += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, details } = await renderPage('Conseil de classe');

    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    // The dialog fades out: its buttons can still be reached for a moment.
    await user.click(
      within(dialog).getByRole('button', { name: 'Terminer la séance' }),
    );

    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(endCalls).toBe(0);
    expect(within(details).getByText('Séance en cours')).toBeInTheDocument();
  });

  test('reports a failure to end the session', async () => {
    server.use(
      http.post(
        `${baseURL}/rooms/:id/end`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, details } = await renderPage('Conseil de classe');

    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Terminer la séance' }),
    );

    expect(
      await screen.findByText(/Une erreur est survenue lors de la fermeture/),
    ).toBeInTheDocument();
  });
});
