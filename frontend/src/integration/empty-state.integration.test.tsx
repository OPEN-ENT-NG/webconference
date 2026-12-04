import { screen, waitFor, within } from '@testing-library/react';
import {
  findRoomButton,
  findRoomDetails,
  mockUserInfoResponse,
  renderApp,
} from './renderApp';
import { mockRoomsApi } from './roomsApi';

const findEmptyScreen = async () =>
  (await screen.findByRole('heading', { name: 'Aucune salle pour le moment' }))
    .parentElement!;

describe('Without any room', () => {
  test('invites to create a first room from the empty screen only', async () => {
    mockRoomsApi({ rooms: [] });
    renderApp();

    const emptyScreen = await findEmptyScreen();
    expect(
      within(emptyScreen).getByText(
        'Créez une salle pour organiser vos visioconférences avec vos élèves, vos collègues ou des invités sans compte ENT.',
      ),
    ).toBeInTheDocument();
    expect(
      await within(emptyScreen).findByRole('button', {
        name: 'Créer une salle',
      }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('root-header')).queryByRole('button', {
        name: 'Créer une salle',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('list', { name: /^Mes salles/ }),
    ).not.toBeInTheDocument();
  });

  test('only explains the empty list without the create right', async () => {
    mockUserInfoResponse({ authorizedActions: [] });
    mockRoomsApi({ rooms: [] });
    renderApp();

    // The page only renders once the session, workflow rights included, is loaded.
    await findEmptyScreen();
    expect(
      screen.queryByRole('button', { name: 'Créer une salle' }),
    ).not.toBeInTheDocument();
  });

  test('creates the first room and shows it in place of the empty screen', async () => {
    const api = mockRoomsApi({ rooms: [] });
    const { user } = renderApp();

    const emptyScreen = await findEmptyScreen();
    await user.click(
      await within(emptyScreen).findByRole('button', {
        name: 'Créer une salle',
      }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Créer une salle',
    });
    await user.type(
      within(dialog).getByLabelText(/Nom de la salle/),
      'Première salle',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Créer la salle' }),
    );

    await waitFor(() =>
      expect(api.requests).toContainEqual({
        method: 'POST',
        path: '/webconference/rooms/false',
        body: expect.objectContaining({ name: 'Première salle' }),
      }),
    );
    expect(await findRoomButton('Première salle')).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(await findRoomDetails('Première salle')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Aucune salle pour le moment' }),
    ).not.toBeInTheDocument();
    expect(
      await within(screen.getByTestId('root-header')).findByRole('button', {
        name: 'Créer une salle',
      }),
    ).toBeInTheDocument();
  });
});
