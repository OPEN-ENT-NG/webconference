import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import {
  User,
  findAlert,
  findRoomDetails,
  getRoomNames,
  openRoomAction,
  renderApp,
} from './renderApp';
import { ApiRequest, mockRoomsApi } from './roomsApi';

const openDeleteConfirmation = async (user: User) => {
  await openRoomAction(user, 'Supprimer');
  return screen.findByRole('dialog', { name: 'Supprimer la salle ?' });
};

const deleteRequests = (requests: ApiRequest[]) =>
  requests.filter(({ method }) => method === 'DELETE');

describe('Deleting a room from the options menu', () => {
  test('asks for a confirmation and sends nothing when cancelled', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();

    const dialog = await openDeleteConfirmation(user);
    expect(dialog).toHaveAccessibleDescription(
      'La salle « Conseil de classe » et ses liens seront supprimés définitivement.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole('button', { name: 'Actions sur la salle' }),
    ).toHaveFocus();
    expect(await getRoomNames()).toEqual([
      'Conseil de classe',
      'Réunion parents-professeurs',
    ]);
    expect(deleteRequests(api.requests)).toEqual([]);
  });

  test('removes the room and moves the focus to the room list', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();

    const dialog = await openDeleteConfirmation(user);
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() =>
      expect(deleteRequests(api.requests)).toEqual([
        { method: 'DELETE', path: '/webconference/rooms/room-1' },
      ]),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Mes salles (1)' }),
      ).toHaveFocus(),
    );
    expect(await getRoomNames()).toEqual(['Réunion parents-professeurs']);
    // The selection falls back on the remaining room.
    expect(
      await findRoomDetails('Réunion parents-professeurs'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('shows the empty screen once the last room is deleted', async () => {
    mockRoomsApi({ rooms: [mockRooms[0]] });
    const { user } = renderApp();

    const dialog = await openDeleteConfirmation(user);
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    expect(
      await screen.findByRole('heading', {
        name: 'Aucune salle pour le moment',
      }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('root-header')).queryByRole('button', {
        name: 'Créer une salle',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Créer une salle' }),
    ).toBeInTheDocument();
  });

  test('moves the focus to the empty screen once the last room is deleted', async () => {
    mockRoomsApi({ rooms: [mockRooms[0]] });
    const { user } = renderApp();

    const dialog = await openDeleteConfirmation(user);
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    const emptyTitle = await screen.findByRole('heading', {
      name: 'Aucune salle pour le moment',
    });
    await waitFor(() => expect(emptyTitle).toHaveFocus());
  });

  test('keeps the room when it cannot be deleted', async () => {
    mockRoomsApi();
    server.use(
      http.delete(
        `${baseURL}/rooms/:id`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user } = renderApp();

    const dialog = await openDeleteConfirmation(user);
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    expect(await findAlert("La salle n'a pas pu être supprimée.")).toHaveClass(
      'alert-danger',
    );
    expect(await getRoomNames()).toContain('Conseil de classe');
    expect(
      screen.getByRole('region', { name: 'Conseil de classe' }),
    ).toBeInTheDocument();
  });
});
