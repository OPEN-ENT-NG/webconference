import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import {
  User,
  findAlert,
  findRoomButton,
  findRoomDetails,
  openRoomAction,
  renderApp,
} from './renderApp';
import { ApiRequest, mockRoomsApi } from './roomsApi';

// A running session keeps its settings: only a room at rest can be edited.
const ROOM_AT_REST = { ...mockRooms[0], active_session: null, opener: null };

const openEditForm = async (user: User) => {
  await openRoomAction(user, 'Modifier');
  const dialog = await screen.findByRole('dialog', {
    name: 'Modifier la salle',
  });
  return {
    dialog,
    nameInput: within(dialog).getByLabelText(/Nom de la salle/),
    submitButton: within(dialog).getByRole('button', { name: 'Modifier' }),
  };
};

const updateRequests = (requests: ApiRequest[]) =>
  requests.filter(({ method }) => method === 'PUT');

describe('Editing a room from the options menu', () => {
  test('hides the edition while a session is running', async () => {
    mockRoomsApi();
    const { user } = renderApp();

    await user.click(
      await screen.findByRole('button', { name: 'Actions sur la salle' }),
    );

    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual(['Partager', 'Envoyer une invitation', 'Supprimer']);
  });

  test('prefills the form with the settings of the room', async () => {
    mockRoomsApi({ rooms: [ROOM_AT_REST, mockRooms[1]] });
    const { user } = renderApp();

    const { dialog, nameInput } = await openEditForm(user);

    expect(nameInput).toHaveValue('Conseil de classe');
    expect(nameInput).toHaveFocus();
    expect(
      within(dialog).getByRole('checkbox', {
        name: "Activer la salle d'attente",
      }),
    ).toBeChecked();
    expect(
      await within(dialog).findByRole('checkbox', {
        name: 'Autoriser les invités sans compte ENT (lien invité)',
      }),
    ).toBeChecked();
  });

  test('sends the new settings and shows them in the details', async () => {
    const api = mockRoomsApi({ rooms: [ROOM_AT_REST, mockRooms[1]] });
    const { user } = renderApp();
    const { dialog, nameInput, submitButton } = await openEditForm(user);

    await user.clear(nameInput);
    await user.type(nameInput, 'Conseil de classe 3e B');
    await user.click(
      within(dialog).getByRole('checkbox', {
        name: "Activer la salle d'attente",
      }),
    );
    await user.click(submitButton);

    await waitFor(() =>
      expect(updateRequests(api.requests)).toEqual([
        {
          method: 'PUT',
          path: '/webconference/rooms/room-1/true',
          body: {
            name: 'Conseil de classe 3e B',
            structure: 'd4c3b2a1',
            allow_waiting_room: false,
            allow_streaming: false,
            streaming_link: null,
            streaming_key: null,
            guest_link_enabled: true,
          },
        },
      ]),
    );
    const details = await findRoomDetails('Conseil de classe 3e B');
    expect(within(details).getByText('3 séances')).toBeInTheDocument();
    expect(await findRoomButton('Conseil de classe 3e B')).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      within(details).getByRole('button', { name: 'Actions sur la salle' }),
    ).toHaveFocus();
  });

  test('turns the guest link off through the route of private rooms', async () => {
    const api = mockRoomsApi({ rooms: [ROOM_AT_REST] });
    const { user } = renderApp();
    const { dialog, submitButton } = await openEditForm(user);

    await user.click(
      await within(dialog).findByRole('checkbox', {
        name: 'Autoriser les invités sans compte ENT (lien invité)',
      }),
    );
    await user.click(submitButton);

    await waitFor(() =>
      expect(updateRequests(api.requests)).toEqual([
        expect.objectContaining({
          path: '/webconference/rooms/room-1/false',
          body: expect.objectContaining({ guest_link_enabled: false }),
        }),
      ]),
    );
  });

  test('keeps the form open when the room cannot be updated', async () => {
    mockRoomsApi({ rooms: [ROOM_AT_REST] });
    server.use(
      http.put(
        `${baseURL}/rooms/:id/:isPublic`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user } = renderApp();
    const { dialog, nameInput, submitButton } = await openEditForm(user);

    await user.clear(nameInput);
    await user.type(nameInput, 'Conseil de classe 3e B');
    await user.click(submitButton);

    expect(await findAlert("La salle n'a pas pu être modifiée.")).toHaveClass(
      'alert-danger',
    );
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Conseil de classe' }),
    ).toBeInTheDocument();
  });

  test('sends nothing when cancelled and gives the focus back to the menu', async () => {
    const api = mockRoomsApi({ rooms: [ROOM_AT_REST] });
    const { user } = renderApp();
    const { dialog, nameInput } = await openEditForm(user);

    await user.type(nameInput, ' modifié');
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Actions sur la salle' }),
    ).toHaveFocus();
    expect(
      screen.getByRole('region', { name: 'Conseil de classe' }),
    ).toBeInTheDocument();
    expect(updateRequests(api.requests)).toEqual([]);
  });
});
