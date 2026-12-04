import { screen, within } from '@testing-library/react';
import { rights } from '~/config/workflows';
import { mockRooms } from '~/mocks/rooms';
import {
  findRoomButton,
  findRoomDetails,
  findRoomList,
  getRoomNames,
  mockUserInfoResponse,
  renderApp,
} from './renderApp';
import { mockRoomsApi } from './roomsApi';

const OTHER_OWNER_ROOM = {
  ...mockRooms[1],
  id: 'room-3',
  name: 'Atelier robotique',
};

describe('Rooms home', () => {
  test('loads the rooms and shows the details of the first one by name', async () => {
    const api = mockRoomsApi({ rooms: [mockRooms[1], mockRooms[0]] });
    renderApp();

    expect(
      await screen.findByRole('heading', { name: 'Visioconférence' }),
    ).toBeInTheDocument();
    expect(await getRoomNames()).toEqual([
      'Conseil de classe',
      'Réunion parents-professeurs',
    ]);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Mes salles (2)' }),
    ).toBeInTheDocument();
    expect(await findRoomButton('Conseil de classe')).toHaveAttribute(
      'aria-current',
      'true',
    );

    const details = await findRoomDetails('Conseil de classe');
    expect(within(details).getByText('Séance en cours')).toBeInTheDocument();
    expect(
      within(details).getByText("Salle d'attente activée · 3 séances"),
    ).toBeInTheDocument();
    expect(
      within(details).getByText('Lancé par Fake User'),
    ).toBeInTheDocument();
    expect(
      within(details).getByRole('button', { name: 'Rejoindre' }),
    ).toBeInTheDocument();
    expect(api.requests).toContainEqual({
      method: 'GET',
      path: '/webconference/rooms',
    });
    expect(api.requests).toContainEqual({
      method: 'GET',
      path: '/webconference/rooms/rights/all',
    });
  });

  test('stacks the room cards in a column beside the details on a large screen', async () => {
    mockRoomsApi();
    renderApp();

    const list = await findRoomList();
    expect(list).toHaveClass('flex-column');
    expect(list).not.toHaveClass('overflow-x-auto');
    expect(
      screen.getByRole('complementary', { name: 'Mes salles (2)' }),
    ).toContainElement(list);
  });

  test('shows the details of another room once chosen', async () => {
    mockRoomsApi();
    const { user } = renderApp();

    await user.click(await findRoomButton('Réunion parents-professeurs'));

    const details = await findRoomDetails('Réunion parents-professeurs');
    expect(within(details).getByText('Séance non lancée')).toBeInTheDocument();
    expect(within(details).getByText('0 séance')).toBeInTheDocument();
    expect(
      within(details).getByRole('heading', { name: 'Liens de partage' }),
    ).toBeInTheDocument();
    expect(
      within(details).getByLabelText('Lien ENT (participants connectés)'),
    ).toHaveValue(`${window.location.origin}/webconference/rooms/room-2/join`);
    expect(
      within(details).queryByLabelText('Lien invité (sans compte ENT)'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Conseil de classe' }),
    ).not.toBeInTheDocument();
    expect(await findRoomButton('Réunion parents-professeurs')).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(await findRoomButton('Conseil de classe')).not.toHaveAttribute(
      'aria-current',
    );
  });

  test('offers neither room creation nor room options without the create right', async () => {
    mockUserInfoResponse({ authorizedActions: [] });
    mockRoomsApi();
    renderApp();

    // The session actions show that the user and his rights are known.
    const details = await findRoomDetails('Conseil de classe');
    expect(
      await within(details).findByRole('button', { name: 'Rejoindre' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Créer une salle' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Actions sur la salle' }),
    ).not.toBeInTheDocument();
  });

  test('offers room creation from the header with the create right', async () => {
    mockRoomsApi();
    renderApp();

    await findRoomDetails('Conseil de classe');
    const header = screen.getByTestId('root-header');
    expect(
      await within(header).findByRole('button', { name: 'Créer une salle' }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Créer une salle' }),
    ).toHaveLength(1);
  });

  test('lets a moderator run the sessions of a room without managing it', async () => {
    mockRoomsApi();
    const { user } = renderApp();

    await user.click(await findRoomButton('Réunion parents-professeurs'));

    const details = await findRoomDetails('Réunion parents-professeurs');
    expect(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    ).toBeInTheDocument();
    expect(
      within(details).queryByRole('button', { name: 'Actions sur la salle' }),
    ).not.toBeInTheDocument();
  });

  test('lets a manager of a shared room edit it from the options menu', async () => {
    mockRoomsApi({
      rooms: [OTHER_OWNER_ROOM],
      rights: [{ resource_id: 'room-3', action: rights.manager.right }],
    });
    const { user } = renderApp();

    const details = await findRoomDetails('Atelier robotique');
    await user.click(
      within(details).getByRole('button', { name: 'Actions sur la salle' }),
    );

    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual(['Modifier', 'Partager', 'Envoyer une invitation', 'Supprimer']);
  });

  test('only shows the links of a room shared without moderation', async () => {
    mockRoomsApi({ rooms: [OTHER_OWNER_ROOM], rights: [] });
    renderApp();

    const details = await findRoomDetails('Atelier robotique');
    expect(
      within(details).getByLabelText('Lien ENT (participants connectés)'),
    ).toBeInTheDocument();
    expect(
      within(details).queryByRole('button', { name: 'Démarrer la séance' }),
    ).not.toBeInTheDocument();
    expect(
      within(details).queryByRole('button', { name: 'Actions sur la salle' }),
    ).not.toBeInTheDocument();
  });
});
