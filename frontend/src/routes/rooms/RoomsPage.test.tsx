import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { mockUserInfo } from '~/mocks/handlers';
import { holdRequest } from '~/mocks/hold';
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

const findRoomList = () => screen.findByRole('list', { name: /^Mes salles/ });

const findRoomButton = async (roomName: string) =>
  within(await findRoomList()).getByRole('button', { name: roomName });

const findRoomItem = async (roomName: string) =>
  within(await findRoomList())
    .getAllByRole('listitem')
    .find((item) => within(item).queryByRole('button', { name: roomName }))!;

const getDetails = (roomName: string) =>
  screen.getByRole('region', { name: roomName });

describe('RoomsPage', () => {
  test('stands a skeleton in for the rooms while they load', async () => {
    const release = holdRequest('get', `${baseURL}/rooms`);
    renderWithRooms(<RoomsPage />);

    const skeleton = await screen.findByRole('status');
    expect(skeleton).toHaveAttribute('aria-busy', 'true');
    expect(skeleton).toHaveTextContent('Chargement en cours…');
    expect(
      within(skeleton).queryByTestId('room-card-skeleton-structure'),
    ).not.toBeInTheDocument();

    release();
    expect(await findRoomList()).toBeInTheDocument();
    expect(skeleton).not.toBeInTheDocument();
  });

  test('holds the line of the structure in the skeleton cards when the user has several structures', async () => {
    mockUserInfoResponse({
      structures: ['d4c3b2a1', 'e5f6a7b8'],
      structureNames: ['Fake School', 'Other School'],
    });
    const release = holdRequest('get', `${baseURL}/rooms`);
    renderWithRooms(<RoomsPage />);

    const skeleton = await screen.findByRole('status');
    expect(
      await within(skeleton).findAllByTestId('room-card-skeleton-structure'),
    ).toHaveLength(3);

    release();
    expect(await findRoomList()).toBeInTheDocument();
  });

  test('lists the rooms by name and selects the first one', async () => {
    mockRoomsResponse([mockRooms[1], mockRooms[0]]);
    renderWithRooms(<RoomsPage />);

    const list = await findRoomList();
    expect(
      screen.getByRole('complementary', { name: 'Mes salles (2)' }),
    ).toContainElement(list);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Mes salles (2)' }),
    ).toBeInTheDocument();
    const [firstRoom, secondRoom] = within(list).getAllByRole('button');
    expect(firstRoom).toHaveAccessibleName('Conseil de classe');
    expect(secondRoom).toHaveAccessibleName('Réunion parents-professeurs');
    expect(firstRoom).toHaveAttribute('aria-current', 'true');
    expect(secondRoom).not.toHaveAttribute('aria-current');

    const details = getDetails('Conseil de classe');
    expect(within(details).getByText('Séance en cours')).toBeInTheDocument();
    expect(
      within(details).getByText("Salle d'attente activée · 3 séances"),
    ).toBeInTheDocument();
    expect(
      within(details).getByText('Lancé par Fake User'),
    ).toBeInTheDocument();
    expect(
      within(details).getByRole('heading', {
        name: 'Inviter des participants',
      }),
    ).toBeInTheDocument();
  });

  test('titles the links of a room without a running session', async () => {
    mockRoomsResponse([mockRooms[1]]);
    renderWithRooms(<RoomsPage />);

    const details = await screen.findByRole('region', {
      name: 'Réunion parents-professeurs',
    });
    expect(within(details).getByText('Séance non lancée')).toBeInTheDocument();
    expect(
      within(details).getByRole('heading', { name: 'Liens de partage' }),
    ).toBeInTheDocument();
    expect(within(details).queryByText(/Lancé par/)).not.toBeInTheDocument();
  });

  test('keeps the rooms on screen when a refetch fails', async () => {
    renderWithRooms(<RoomsPage />);
    await findRoomList();

    server.use(
      http.get(
        `${baseURL}/rooms`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    await queryClient.refetchQueries({ queryKey: ['rooms', 'list'] });

    expect(
      within(await findRoomList()).getAllByRole('button', {
        name: /Conseil de classe|Réunion parents-professeurs/,
      }),
    ).toHaveLength(2);
    expect(
      screen.queryByText(
        "Les salles n'ont pas pu être chargées. Veuillez rafraîchir la page.",
      ),
    ).not.toBeInTheDocument();
  });

  test.each([
    ['rooms', `${baseURL}/rooms`],
    ['rights', `${baseURL}/rooms/rights/all`],
  ])(
    'reports a failure to load the %s instead of the rooms',
    async (_data, url) => {
      server.use(http.get(url, () => new HttpResponse(null, { status: 500 })));
      renderWithRooms(<RoomsPage />);

      expect(
        await screen.findByText(
          "Les salles n'ont pas pu être chargées. Veuillez rafraîchir la page.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('list', { name: /^Mes salles/ }),
      ).not.toBeInTheDocument();
    },
  );

  test('shows the features of each room', async () => {
    mockRoomsResponse([
      mockRooms[0],
      { ...mockRooms[0], id: 'room-3', name: 'Atelier', active_session: null },
      { ...mockRooms[1], collab: true },
    ]);
    renderWithRooms(<RoomsPage />);

    // The subtitle reads the running session out, which takes the place of the waiting room.
    const runningItem = await findRoomItem('Conseil de classe');
    expect(
      within(runningItem).getByText('Séance en cours'),
    ).toBeInTheDocument();
    expect(within(runningItem).queryByRole('img')).not.toBeInTheDocument();

    const waitingItem = await findRoomItem('Atelier');
    expect(within(waitingItem).getAllByRole('img')).toHaveLength(1);
    expect(
      within(waitingItem).getByRole('img', { name: "Salle d'attente activée" }),
    ).toBeInTheDocument();

    const sharedItem = await findRoomItem('Réunion parents-professeurs');
    expect(within(sharedItem).getAllByRole('img')).toHaveLength(1);
    expect(
      within(sharedItem).getByRole('img', { name: 'Salle partagée' }),
    ).toBeInTheDocument();
  });

  test('shows the details of the selected room and keeps it after a refetch', async () => {
    const user = userEvent.setup();
    renderWithRooms(<RoomsPage />);

    await user.click(await findRoomButton('Réunion parents-professeurs'));

    expect(
      within(getDetails('Réunion parents-professeurs')).getByText(
        'Séance non lancée',
      ),
    ).toBeInTheDocument();

    await queryClient.refetchQueries({ queryKey: ['rooms', 'list'] });

    expect(getDetails('Réunion parents-professeurs')).toBeInTheDocument();
    expect(
      within(await findRoomList()).getByRole('button', {
        name: 'Réunion parents-professeurs',
        current: true,
      }),
    ).toBeInTheDocument();
    expect(await findRoomButton('Conseil de classe')).not.toHaveAttribute(
      'aria-current',
    );
  });

  test('shows the structure of the rooms when the user has several structures', async () => {
    mockUserInfoResponse({
      structures: ['d4c3b2a1', 'e5f6a7b8'],
      structureNames: ['Fake School', 'Other School'],
    });
    renderWithRooms(<RoomsPage />);

    // A running session takes the place of the structure under the room name.
    const secondItem = await findRoomItem('Réunion parents-professeurs');
    expect(
      await within(secondItem).findByText('Fake School'),
    ).toBeInTheDocument();
    expect(
      within(getDetails('Conseil de classe')).getByText(
        "Fake School · Salle d'attente activée · 3 séances",
      ),
    ).toBeInTheDocument();
  });

  test('shows the ENT link and the guest link of the room', async () => {
    renderWithRooms(<RoomsPage />);

    expect(
      await screen.findByLabelText('Lien ENT (participants connectés)'),
    ).toHaveValue(`${window.location.origin}/webconference/rooms/room-1/join`);
    const guestLink = await screen.findByLabelText(
      'Lien invité (sans compte ENT)',
    );
    expect(guestLink).toHaveValue(mockRooms[0].guest_link);
    expect(guestLink).toHaveAccessibleDescription(
      /^Ce lien vaut pour la séance en cours/,
    );
    expect(
      screen.getByRole('button', {
        name: 'Copier le lien – Lien ENT (participants connectés)',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Copier le lien – Lien invité (sans compte ENT)',
      }),
    ).toBeInTheDocument();
  });

  test('hides the guest link when public links are not allowed', async () => {
    server.use(
      http.get(`${baseURL}/allowsPublic`, () =>
        HttpResponse.json({ allow_public_link: false }),
      ),
    );
    renderWithRooms(<RoomsPage />);

    expect(
      await screen.findByLabelText('Lien ENT (participants connectés)'),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Lien invité (sans compte ENT)'),
    ).not.toBeInTheDocument();
  });

  test('offers the actions menu on the rooms the user manages', async () => {
    const user = userEvent.setup();
    renderWithRooms(<RoomsPage />);

    const trigger = await screen.findByRole('button', {
      name: 'Actions sur la salle',
    });
    await user.click(trigger);

    const menu = screen.getByRole('menu');
    expect(menu).toHaveAttribute('id', trigger.getAttribute('aria-controls'));
    // The running session hides the edition of the room.
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Partager', 'Envoyer une invitation', 'Supprimer']);

    await user.click(await findRoomButton('Réunion parents-professeurs'));

    expect(
      screen.queryByRole('button', { name: 'Actions sur la salle' }),
    ).not.toBeInTheDocument();
  });

  test('leaves the actions menu out for a manager without the create right', async () => {
    mockUserInfoResponse({ authorizedActions: [] });
    renderWithRooms(<RoomsPage />);

    // The session actions show that the owner is known.
    const details = await screen.findByRole('region', {
      name: 'Conseil de classe',
    });
    expect(
      await within(details).findByRole('button', { name: 'Rejoindre' }),
    ).toBeInTheDocument();
    expect(
      within(details).queryByRole('button', { name: 'Actions sur la salle' }),
    ).not.toBeInTheDocument();
  });

  test('edits a managed room without a running session', async () => {
    const user = userEvent.setup();
    mockRoomsResponse([{ ...mockRooms[0], active_session: null }]);
    renderWithRooms(<RoomsPage />);

    await user.click(
      await screen.findByRole('button', { name: 'Actions sur la salle' }),
    );
    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual(['Modifier', 'Partager', 'Envoyer une invitation', 'Supprimer']);
    await user.click(screen.getByRole('menuitem', { name: 'Modifier' }));

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Modifier la salle' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Nom de la salle/)).toHaveFocus();
  });

  test('gives the focus back to the actions menu when a modal closes', async () => {
    const user = userEvent.setup();
    mockRoomsResponse([{ ...mockRooms[0], active_session: null }]);
    renderWithRooms(<RoomsPage />);

    const trigger = await screen.findByRole('button', {
      name: 'Actions sur la salle',
    });
    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: 'Modifier' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Annuler',
      }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  test('asks for a confirmation before deleting a room', async () => {
    const user = userEvent.setup();
    const deletedRoomIds: string[] = [];
    server.use(
      http.get(`${baseURL}/rooms`, () =>
        HttpResponse.json(
          mockRooms.filter(({ id }) => !deletedRoomIds.includes(id)),
        ),
      ),
      http.delete(`${baseURL}/rooms/:id`, ({ params }) => {
        deletedRoomIds.push(params.id as string);
        return HttpResponse.json({});
      }),
    );
    renderWithRooms(<RoomsPage />);

    const trigger = await screen.findByRole('button', {
      name: 'Actions sur la salle',
    });
    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
    await user.click(
      within(
        screen.getByRole('dialog', { name: 'Supprimer la salle ?' }),
      ).getByRole('button', { name: 'Annuler' }),
    );

    expect(trigger).toHaveFocus();
    expect(deletedRoomIds).toEqual([]);

    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
    const dialog = screen.getByRole('dialog', { name: 'Supprimer la salle ?' });
    expect(dialog).toHaveAccessibleDescription(
      'La salle « Conseil de classe » et ses liens seront supprimés définitivement.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await vi.waitFor(() => expect(deletedRoomIds).toEqual(['room-1']));
    // The menu now acts on another room: the focus goes back to the room list.
    await vi.waitFor(() =>
      expect(
        screen.getByRole('heading', { name: /^Mes salles/ }),
      ).toHaveFocus(),
    );
  });

  test('moves the focus to the empty screen once the last room is deleted', async () => {
    const user = userEvent.setup();
    let rooms = [mockRooms[0]];
    server.use(
      http.get(`${baseURL}/rooms`, () => HttpResponse.json(rooms)),
      http.delete(`${baseURL}/rooms/:id`, () => {
        rooms = [];
        return HttpResponse.json({});
      }),
    );
    renderWithRooms(<RoomsPage />);

    await user.click(
      await screen.findByRole('button', { name: 'Actions sur la salle' }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
    await user.click(
      within(
        screen.getByRole('dialog', { name: 'Supprimer la salle ?' }),
      ).getByRole('button', { name: 'Supprimer' }),
    );

    await vi.waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Aucune salle pour le moment' }),
      ).toHaveFocus(),
    );
  });

  test('invites to create a room when there is none', async () => {
    const user = userEvent.setup();
    mockRoomsResponse([]);
    renderWithRooms(<RoomsPage />);

    expect(
      await screen.findByRole('heading', {
        name: 'Aucune salle pour le moment',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Créez une salle pour organiser vos visioconférences avec vos élèves, vos collègues ou des invités sans compte ENT.',
      ),
    ).toBeInTheDocument();

    const createButton = await screen.findByRole('button', {
      name: 'Créer une salle',
    });
    await user.click(createButton);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Créer une salle')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    expect(createButton).toHaveFocus();
  });

  test('only explains the empty list without the create right', async () => {
    mockRoomsResponse([]);
    mockUserInfoResponse({ authorizedActions: [] });
    renderWithRooms(<RoomsPage />);

    expect(
      await screen.findByRole('heading', {
        name: 'Aucune salle pour le moment',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Aucune salle ne vous a été partagée pour le moment.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Créez une salle/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Créer une salle' }),
    ).not.toBeInTheDocument();
  });
});

describe('RoomsPage below the large breakpoint', () => {
  const scrollIntoView = vi.fn();
  const matchMedia = window.matchMedia;

  const mockReducedMotion = () =>
    vi
      .spyOn(window, 'matchMedia')
      .mockImplementation((query) =>
        query.includes('prefers-reduced-motion')
          ? { ...matchMedia(query), matches: true }
          : matchMedia(query),
      );

  beforeEach(() => {
    vi.stubGlobal('innerWidth', 375);
    // jsdom does not implement scrolling.
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    scrollIntoView.mockReset();
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });

  test('moves to the details of the chosen room', async () => {
    const user = userEvent.setup();
    renderWithRooms(<RoomsPage />);

    await user.click(await findRoomButton('Réunion parents-professeurs'));

    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'nearest',
    });
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Réunion parents-professeurs',
      }),
    ).toHaveFocus();
  });

  test('jumps to the details when the user reduces motion', async () => {
    const user = userEvent.setup();
    mockReducedMotion();
    renderWithRooms(<RoomsPage />);

    await user.click(await findRoomButton('Réunion parents-professeurs'));

    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'auto',
      block: 'nearest',
    });
  });
});
