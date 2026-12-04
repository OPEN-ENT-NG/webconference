import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import {
  User,
  findAlert,
  findRoomButton,
  findRoomDetails,
  getRoomNames,
  mockUserInfoResponse,
  renderApp,
} from './renderApp';
import { mockRoomsApi } from './roomsApi';

const openCreateForm = async (user: User) => {
  const createButton = await within(
    await screen.findByTestId('root-header'),
  ).findByRole('button', { name: 'Créer une salle' });
  await user.click(createButton);
  const dialog = await screen.findByRole('dialog', { name: 'Créer une salle' });
  return {
    createButton,
    dialog,
    nameInput: within(dialog).getByLabelText(/Nom de la salle/),
    submitButton: within(dialog).getByRole('button', {
      name: 'Créer la salle',
    }),
  };
};

const createRequests = (requests: { method: string }[]) =>
  requests.filter(({ method }) => method === 'POST');

describe('Creating a room from the header', () => {
  test('opens an empty form with the waiting room enabled', async () => {
    mockRoomsApi();
    const { user } = renderApp();

    const { dialog, nameInput } = await openCreateForm(user);

    expect(nameInput).toHaveValue('');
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
    ).not.toBeChecked();
    expect(
      within(dialog).getByRole('checkbox', { name: 'Activer le streaming' }),
    ).not.toBeChecked();
  });

  test('refuses a blank name and sends nothing', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();
    const { dialog, nameInput, submitButton } = await openCreateForm(user);

    await user.type(nameInput, '   ');
    await user.click(submitButton);

    expect(
      await within(dialog).findByText('Saisissez le nom de la salle.'),
    ).toBeInTheDocument();
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput).toHaveAccessibleDescription(
      'Saisissez le nom de la salle.',
    );
    expect(createRequests(api.requests)).toEqual([]);
  });

  test('requires the streaming link and key once streaming is enabled', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();
    const { dialog, nameInput, submitButton } = await openCreateForm(user);

    await user.type(nameInput, 'Atelier');
    await user.click(
      within(dialog).getByRole('checkbox', { name: 'Activer le streaming' }),
    );
    await user.click(submitButton);

    expect(
      await within(dialog).findByText('Saisissez le lien de diffusion.'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Saisissez la clé de diffusion.'),
    ).toBeInTheDocument();

    await user.type(
      within(dialog).getByLabelText(/Lien de diffusion/),
      'rtmp://stream.example/live',
    );
    await user.type(within(dialog).getByLabelText(/Clé de diffusion/), 'key');
    await user.click(submitButton);

    expect(
      await within(dialog).findByText(
        "Le lien de diffusion saisi n'est pas un lien autorisé.",
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText('Saisissez la clé de diffusion.'),
    ).not.toBeInTheDocument();
    expect(createRequests(api.requests)).toEqual([]);
  });

  test('sends the room settings and selects the new room in the list', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();
    const { dialog, createButton, nameInput, submitButton } =
      await openCreateForm(user);

    await user.type(nameInput, '  Atelier théâtre ');
    await user.click(
      within(dialog).getByRole('checkbox', {
        name: "Activer la salle d'attente",
      }),
    );
    await user.click(
      await within(dialog).findByRole('checkbox', {
        name: 'Autoriser les invités sans compte ENT (lien invité)',
      }),
    );
    await user.click(
      within(dialog).getByRole('checkbox', { name: 'Activer le streaming' }),
    );
    await user.type(
      within(dialog).getByLabelText(/Lien de diffusion/),
      'rtmp://peertube.example/live',
    );
    await user.type(
      within(dialog).getByLabelText(/Clé de diffusion/),
      'secret-key',
    );
    await user.click(submitButton);

    await waitFor(() =>
      expect(createRequests(api.requests)).toEqual([
        {
          method: 'POST',
          path: '/webconference/rooms/true',
          body: {
            name: 'Atelier théâtre',
            structure: 'd4c3b2a1',
            allow_waiting_room: false,
            allow_streaming: true,
            streaming_link: 'rtmp://peertube.example/live',
            streaming_key: 'secret-key',
            guest_link_enabled: true,
          },
        },
      ]),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(await findRoomButton('Atelier théâtre')).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(await getRoomNames()).toEqual([
      'Atelier théâtre',
      'Conseil de classe',
      'Réunion parents-professeurs',
    ]);
    const details = await findRoomDetails('Atelier théâtre');
    expect(within(details).getByText('Séance non lancée')).toBeInTheDocument();
    expect(
      within(details).getByLabelText('Lien invité (sans compte ENT)'),
    ).toHaveValue('https://ent.example/webconference/pub/created-room-1');
    // The list refetched after the creation is what shows the new room.
    expect(
      api.requests.filter(({ path }) => path === '/webconference/rooms'),
    ).toHaveLength(2);
    expect(createButton).toHaveFocus();
  });

  test('creates the room in the structure the user picks', async () => {
    mockUserInfoResponse({
      structures: ['d4c3b2a1', 'e5f6a7b8'],
      structureNames: ['Fake School', 'Other School'],
    });
    const api = mockRoomsApi();
    const { user } = renderApp();
    const { dialog, nameInput, submitButton } = await openCreateForm(user);

    const structureField = within(dialog).getByRole('group', {
      name: 'Établissement',
    });
    const structureSelect = within(structureField).getByRole('combobox');
    expect(structureSelect).toHaveTextContent('Fake School');
    await user.click(structureSelect);
    await user.click(screen.getByRole('menuitem', { name: 'Other School' }));
    await user.type(nameInput, 'Atelier');
    await user.click(submitButton);

    await waitFor(() =>
      expect(createRequests(api.requests)).toEqual([
        expect.objectContaining({
          body: expect.objectContaining({ structure: 'e5f6a7b8' }),
        }),
      ]),
    );
    const details = await findRoomDetails('Atelier');
    expect(within(details).getByText(/^Other School · /)).toBeInTheDocument();
  });

  test('keeps the form open when the room cannot be created', async () => {
    mockRoomsApi();
    server.use(
      http.post(
        `${baseURL}/rooms/:isPublic`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user } = renderApp();
    const { dialog, nameInput, submitButton } = await openCreateForm(user);

    await user.type(nameInput, 'Atelier');
    await user.click(submitButton);

    expect(await findAlert("La salle n'a pas pu être créée.")).toHaveClass(
      'alert-danger',
    );
    expect(dialog).toBeInTheDocument();
    expect(nameInput).toHaveValue('Atelier');
    expect(await getRoomNames()).not.toContain('Atelier');
  });

  test('closes the form without sending anything when cancelled', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();
    const { dialog, createButton, nameInput } = await openCreateForm(user);

    await user.type(nameInput, 'Atelier');
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(createButton).toHaveFocus();
    expect(createRequests(api.requests)).toEqual([]);
  });
});
