import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import { stubJoinWindow } from './browser';
import {
  findAlert,
  findRoomButton,
  findRoomDetails,
  renderApp,
} from './renderApp';
import { ApiRequest, mockRoomsApi } from './roomsApi';

const STREAMED_ROOM = {
  ...mockRooms[0],
  allow_streaming: true,
  streaming_link: 'rtmp://peertube.example/live',
  streaming_key: 'key',
};

const getPaths = (requests: ApiRequest[]) => requests.map(({ path }) => path);

describe('Starting and joining a session', () => {
  test('starts the session of a room at rest in a new window', async () => {
    const { open, joinWindow } = stubJoinWindow();
    const api = mockRoomsApi();
    const { user } = renderApp();

    await user.click(await findRoomButton('Réunion parents-professeurs'));
    const details = await findRoomDetails('Réunion parents-professeurs');
    await user.click(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    );

    await waitFor(() =>
      expect(joinWindow.location.href).toBe('/webconference/rooms/room-2/join'),
    );
    expect(open).toHaveBeenCalledWith('', '_blank');
    // The meeting page must not be able to navigate the room list.
    expect(joinWindow.opener).toBeNull();
    expect(getPaths(api.requests)).toContain(
      '/webconference/rooms/room-2/running',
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
    expect(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    ).toBeInTheDocument();
    expect(
      within(details).getByRole('heading', {
        name: 'Inviter des participants',
      }),
    ).toBeInTheDocument();
  });

  test('joins a running session without counting a new one', async () => {
    const { joinWindow } = stubJoinWindow();
    mockRoomsApi();
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    await user.click(
      within(details).getByRole('button', { name: 'Rejoindre' }),
    );

    await waitFor(() =>
      expect(joinWindow.location.href).toBe('/webconference/rooms/room-1/join'),
    );
    expect(
      within(details).getByText("Salle d'attente activée · 3 séances"),
    ).toBeInTheDocument();
    expect(
      within(details).getByText('Lancé par Fake User'),
    ).toBeInTheDocument();
  });

  test('joins the session someone else opened meanwhile once the list is reloaded', async () => {
    const { joinWindow } = stubJoinWindow();
    const api = mockRoomsApi();
    const { user } = renderApp();

    await user.click(await findRoomButton('Réunion parents-professeurs'));
    const details = await findRoomDetails('Réunion parents-professeurs');
    api.updateRoom('room-2', {
      active_session: 'session-2',
      opener: 'Marie Durand',
    });
    await user.click(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    );

    expect(
      await findAlert(
        'Une session est déjà en cours pour la salle que vous souhaitez ouvrir.',
      ),
    ).toHaveClass('alert-info');
    expect(joinWindow.close).toHaveBeenCalled();
    expect(joinWindow.location.href).toBe('');
    // The list is reloaded a moment later and shows who opened the room.
    expect(
      await within(details).findByText('Lancé par Marie Durand'),
    ).toBeInTheDocument();
    expect(
      within(details).getByRole('button', { name: 'Rejoindre' }),
    ).toBeInTheDocument();
  });
});

describe('Streaming a running session', () => {
  test('offers to join, stream and end a running session', async () => {
    mockRoomsApi({ rooms: [STREAMED_ROOM] });
    renderApp();

    const details = await findRoomDetails('Conseil de classe');
    const actions = within(details)
      .getAllByRole('button')
      .map((button) => button.textContent)
      .filter((label) =>
        ['Rejoindre', 'Démarrer le streaming', 'Terminer la séance'].includes(
          label ?? '',
        ),
      );
    expect(actions).toEqual([
      'Rejoindre',
      'Démarrer le streaming',
      'Terminer la séance',
    ]);
  });

  test('offers no streaming on a room that does not allow it', async () => {
    mockRoomsApi();
    renderApp();

    const details = await findRoomDetails('Conseil de classe');
    expect(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    ).toBeInTheDocument();
    expect(
      within(details).queryByRole('button', { name: /streaming/ }),
    ).not.toBeInTheDocument();
  });

  test('starts then stops the stream', async () => {
    const api = mockRoomsApi({ rooms: [STREAMED_ROOM] });
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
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
    expect(
      getPaths(api.requests).filter((path) => path.includes('/stream/')),
    ).toEqual([
      '/webconference/rooms/room-1/stream/start',
      '/webconference/rooms/room-1/stream/stop',
    ]);
  });

  test('reports a stream that cannot be started', async () => {
    mockRoomsApi({ rooms: [STREAMED_ROOM] });
    server.use(
      http.get(
        `${baseURL}/rooms/:id/stream/start`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    await user.click(
      within(details).getByRole('button', { name: 'Démarrer le streaming' }),
    );

    expect(
      await findAlert("Le stream n'a pas pu être lancé ou arrêté."),
    ).toHaveClass('alert-danger');
    expect(
      within(details).getByRole('button', { name: 'Démarrer le streaming' }),
    ).toBeInTheDocument();
  });
});

describe('Ending a session', () => {
  test('asks for a confirmation with the people still connected', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Terminer la séance ?',
    });
    expect(dialog).toHaveAccessibleDescription(
      '4 participants, dont 1 modérateur, sont encore connectés. Terminer la séance les déconnectera tous.',
    );
    expect(getPaths(api.requests)).toEqual(
      expect.arrayContaining([
        '/webconference/rooms/room-1/running',
        '/webconference/rooms/room-1/meetingInfo',
      ]),
    );
  });

  test('ends the session once confirmed', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Terminer la séance ?',
    });
    await user.click(
      within(dialog).getByRole('button', { name: 'Terminer la séance' }),
    );

    await waitFor(() =>
      expect(getPaths(api.requests)).toContain(
        '/webconference/rooms/room-1/end',
      ),
    );
    expect(
      await within(details).findByText('Séance non lancée'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(details).getByRole('button', { name: 'Démarrer la séance' }),
      ).toHaveFocus(),
    );
    expect(within(details).queryByText(/Lancé par/)).not.toBeInTheDocument();
    // The confirmation fades out with its own end button: the session one is gone.
    expect(
      within(details).queryByTestId('room-session-actions-end'),
    ).not.toBeInTheDocument();
    const card = (await findRoomButton('Conseil de classe')).closest('li')!;
    expect(within(card).queryByText('Séance en cours')).not.toBeInTheDocument();
  });

  test('sends nothing when the end is cancelled', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    const endButton = within(details).getByRole('button', {
      name: 'Terminer la séance',
    });
    await user.click(endButton);
    const dialog = await screen.findByRole('dialog', {
      name: 'Terminer la séance ?',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    expect(endButton).toHaveFocus();
    expect(within(details).getByText('Séance en cours')).toBeInTheDocument();
    expect(getPaths(api.requests)).not.toContain(
      '/webconference/rooms/room-1/end',
    );
  });

  test('reports a session that already ended without asking anything', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    // The meeting closed on the server since the list was loaded.
    api.updateRoom('room-1', { active_session: null });
    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );

    expect(await findAlert('Cette salle est déjà fermée')).toHaveClass(
      'alert-info',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      await within(details).findByText('Séance non lancée'),
    ).toBeInTheDocument();
  });
});
