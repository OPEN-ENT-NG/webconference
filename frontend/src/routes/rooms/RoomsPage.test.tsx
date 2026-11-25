import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { mockUserInfo } from '~/mocks/handlers';
import { renderWithRooms } from '~/mocks/render';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { queryClient } from '~/providers';
import { baseURL } from '~/services/api/rooms.service';
import { RoomsPage } from './RoomsPage';

const mockRoomsResponse = (rooms: unknown[]) =>
  server.use(http.get(`${baseURL}/rooms`, () => HttpResponse.json(rooms)));

const mockUserInfoResponse = (overrides: object) =>
  server.use(
    http.get('/auth/oauth2/userinfo', () =>
      HttpResponse.json({ ...mockUserInfo, ...overrides }),
    ),
  );

const getRoomItems = async () => {
  const list = await screen.findByRole('list');
  return within(list).getAllByRole('listitem');
};

const selectRoom = async (item: HTMLElement) => {
  // The framework card handles clicks through a transparent full-size button.
  await userEvent.click(within(item).getByRole('button'));
};

const getDetails = (roomName: string) =>
  screen.getByRole('region', { name: roomName });

describe('RoomsPage', () => {
  test('lists the rooms by name and selects the first one', async () => {
    mockRoomsResponse([mockRooms[1], mockRooms[0]]);
    renderWithRooms(<RoomsPage />);

    const items = await getRoomItems();
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('Conseil de classe'),
      expect.stringContaining('Réunion parents-professeurs'),
    ]);
    expect(items[0]).toHaveAttribute('aria-current', 'true');
    const details = getDetails('Conseil de classe');
    expect(within(details).getByText('Séance en cours')).toBeInTheDocument();
    expect(
      within(details).getByText(
        "Salle d'attente activée · Salle ouverte par Fake User · 3 séances",
      ),
    ).toBeInTheDocument();
  });

  test('keeps the rooms on screen when a refetch fails', async () => {
    renderWithRooms(<RoomsPage />);
    await getRoomItems();

    server.use(
      http.get(
        `${baseURL}/rooms`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    await queryClient.refetchQueries({ queryKey: ['rooms', 'list'] });

    expect(await getRoomItems()).toHaveLength(2);
    expect(
      screen.queryByText(
        "Les salles n'ont pas pu être chargées. Veuillez rafraîchir la page.",
      ),
    ).not.toBeInTheDocument();
  });

  test('shows the features of each room', async () => {
    renderWithRooms(<RoomsPage />);

    const [firstItem, secondItem] = await getRoomItems();
    expect(
      within(firstItem).getByRole('img', { name: "Salle d'attente activée" }),
    ).toBeInTheDocument();
    expect(within(secondItem).queryByRole('img')).not.toBeInTheDocument();
  });

  test('shows the details of the selected room and keeps it after a refetch', async () => {
    renderWithRooms(<RoomsPage />);

    const [, secondItem] = await getRoomItems();
    await selectRoom(secondItem);

    expect(
      within(getDetails('Réunion parents-professeurs')).getByText(
        'Aucune séance en cours',
      ),
    ).toBeInTheDocument();

    await queryClient.refetchQueries({ queryKey: ['rooms', 'list'] });

    expect(getDetails('Réunion parents-professeurs')).toBeInTheDocument();
    expect(secondItem).toHaveAttribute('aria-current', 'true');
  });

  test('shows the structure of the rooms when the user has several structures', async () => {
    mockUserInfoResponse({
      structures: ['d4c3b2a1', 'e5f6a7b8'],
      structureNames: ['Fake School', 'Other School'],
    });
    renderWithRooms(<RoomsPage />);

    const [firstItem] = await getRoomItems();
    expect(
      await within(firstItem).findByText('Fake School'),
    ).toBeInTheDocument();
  });

  test('shows the ENT link and the guest link of the room', async () => {
    renderWithRooms(<RoomsPage />);

    expect(await screen.findByLabelText("Lien via l'ENT")).toHaveValue(
      `${window.location.origin}/webconference/rooms/room-1/join`,
    );
    expect(await screen.findByLabelText('Lien invité')).toHaveValue(
      mockRooms[0].guest_link,
    );
    expect(
      screen.getByText(/Ce lien vaut pour la séance en cours/),
    ).toBeInTheDocument();
  });

  test('hides the guest link when public links are not allowed', async () => {
    server.use(
      http.get(`${baseURL}/allowsPublic`, () =>
        HttpResponse.json({ allow_public_link: false }),
      ),
    );
    renderWithRooms(<RoomsPage />);

    expect(await screen.findByLabelText("Lien via l'ENT")).toBeInTheDocument();
    expect(screen.queryByLabelText('Lien invité')).not.toBeInTheDocument();
  });

  test('offers the actions menu on the rooms the user manages', async () => {
    const user = userEvent.setup();
    renderWithRooms(<RoomsPage />);

    await user.click(
      await screen.findByRole('button', { name: 'Actions sur la salle' }),
    );

    expect(screen.getByRole('menuitem', { name: 'Modifier' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(
      screen.getByRole('menuitem', { name: 'Inviter par la messagerie' }),
    ).toBeInTheDocument();

    const [, secondItem] = await getRoomItems();
    await selectRoom(secondItem);

    expect(
      screen.queryByRole('button', { name: 'Actions sur la salle' }),
    ).not.toBeInTheDocument();
  });

  test('asks for a confirmation before deleting a room', async () => {
    const user = userEvent.setup();
    let deletedRoomId: string | undefined;
    server.use(
      http.delete(`${baseURL}/rooms/:id`, ({ params }) => {
        deletedRoomId = params.id as string;
        return HttpResponse.json({});
      }),
    );
    renderWithRooms(<RoomsPage />);

    await user.click(
      await screen.findByRole('button', { name: 'Actions sur la salle' }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(
        'Êtes-vous sûr(e) de vouloir supprimer cette salle ?',
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await vi.waitFor(() => expect(deletedRoomId).toBe('room-1'));
  });

  test('invites to create a room when there is none', async () => {
    const user = userEvent.setup();
    mockRoomsResponse([]);
    renderWithRooms(<RoomsPage />);

    expect(
      await screen.findByRole('heading', {
        name: 'Communiquez facilement même à distance',
      }),
    ).toBeInTheDocument();
    const text = screen.getByText(/Créez une salle, partagez la et discutez/);
    expect(text.querySelector('br')).toBeInTheDocument();

    await user.click(
      await screen.findByRole('button', { name: 'Créer une salle' }),
    );

    expect(
      within(screen.getByRole('dialog')).getByText('Créer une salle'),
    ).toBeInTheDocument();
  });

  test('only explains the empty list without the create right', async () => {
    mockRoomsResponse([]);
    mockUserInfoResponse({ authorizedActions: [] });
    renderWithRooms(<RoomsPage />);

    expect(
      await screen.findByText(
        'Aucune salle ne vous a été partagée pour le moment.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Créer une salle' }),
    ).not.toBeInTheDocument();
  });
});
