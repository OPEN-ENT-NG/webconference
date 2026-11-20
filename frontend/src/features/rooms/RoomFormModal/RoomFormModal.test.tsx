import { useEdificeClient } from '@edifice.io/react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { ReactNode } from 'react';
import { mockUserInfo } from '~/mocks/handlers';
import { renderWithRooms } from '~/mocks/render';
import { mockRoomRecord, mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import { RoomFormModal } from './RoomFormModal';

type SentRequest = { method: string; path: string; body: unknown };

const recordRoomRequests = () => {
  const requests: SentRequest[] = [];
  const record = async ({ request }: { request: Request }) => {
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body: await request.json(),
    });
    return HttpResponse.json({ ...mockRoomRecord, id: 'room-3' });
  };
  server.use(
    http.post(`${baseURL}/rooms/:isPublic`, record),
    http.put(`${baseURL}/rooms/:id/:isPublic`, record),
  );
  return requests;
};

const mockUserInfoResponse = (overrides: object) =>
  server.use(
    http.get('/auth/oauth2/userinfo', () =>
      HttpResponse.json({ ...mockUserInfo, ...overrides }),
    ),
  );

// The application opens the form once the session is loaded.
const WhenSessionLoaded = ({ children }: { children: ReactNode }) =>
  useEdificeClient().init ? children : null;

const renderForm = async (room?: (typeof mockRooms)[number]) => {
  const onClose = vi.fn();
  renderWithRooms(
    <WhenSessionLoaded>
      <RoomFormModal room={room} onClose={onClose} />
    </WhenSessionLoaded>,
  );
  const dialog = await screen.findByRole('dialog');
  return {
    user: userEvent.setup(),
    onClose,
    dialog,
    nameInput: within(dialog).getByLabelText(/Nom de la salle/),
    submitButton: within(dialog).getByRole('button', {
      name: room ? 'Modifier' : 'Créer',
    }),
  };
};

describe('RoomFormModal', () => {
  test('starts with the waiting room enabled and the name empty', async () => {
    const { dialog, nameInput, submitButton } = await renderForm();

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
    expect(nameInput).toHaveAttribute('maxlength', '50');
    expect(within(dialog).getByText('0 / 50')).toBeInTheDocument();
    expect(submitButton).toBeDisabled();
  });

  test('creates the room once named', async () => {
    const requests = recordRoomRequests();
    const { user, onClose, nameInput, submitButton } = await renderForm();

    await user.type(nameInput, '  ');
    expect(submitButton).toBeDisabled();
    await user.type(nameInput, 'Atelier');
    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests).toEqual([
      {
        method: 'POST',
        path: '/webconference/rooms/false',
        body: {
          name: 'Atelier',
          structure: 'd4c3b2a1',
          allow_waiting_room: true,
          allow_streaming: false,
          streaming_link: null,
          streaming_key: null,
          guest_link_enabled: false,
        },
      },
    ]);
  });

  test('hides the guest link option when public links are not allowed', async () => {
    server.use(
      http.get(`${baseURL}/allowsPublic`, () =>
        HttpResponse.json({ allow_public_link: 'false' }),
      ),
    );
    const { dialog } = await renderForm();

    await vi.waitFor(() =>
      expect(
        within(dialog).queryByRole('checkbox', { name: /lien invité/ }),
      ).not.toBeInTheDocument(),
    );
  });

  test('requires the streaming link and key when streaming is enabled', async () => {
    const { user, dialog, nameInput, submitButton } = await renderForm();

    await user.type(nameInput, 'Atelier');
    await user.click(
      within(dialog).getByRole('checkbox', {
        name: 'Activer le streaming de la salle',
      }),
    );
    expect(submitButton).toBeDisabled();

    await user.type(
      within(dialog).getByLabelText(/URL RTMP/),
      'rtmp://peertube.example/live',
    );
    expect(submitButton).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/Clé de diffusion/), 'key');

    expect(submitButton).toBeEnabled();
  });

  test('refuses a streaming link outside the allowed platforms', async () => {
    const requests = recordRoomRequests();
    const { user, dialog, onClose, nameInput, submitButton } =
      await renderForm();

    await user.type(nameInput, 'Atelier');
    await user.click(
      within(dialog).getByRole('checkbox', {
        name: 'Activer le streaming de la salle',
      }),
    );
    await user.type(
      within(dialog).getByLabelText(/URL RTMP/),
      'rtmp://stream.example/live',
    );
    await user.type(within(dialog).getByLabelText(/Clé de diffusion/), 'key');
    await user.click(submitButton);

    expect(
      await screen.findByText("Le lien RMTP saisi n'est pas un lien autorisé"),
    ).toBeInTheDocument();
    expect(requests).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('updates an existing room with its moderation state', async () => {
    const requests = recordRoomRequests();
    const { user, onClose, nameInput, submitButton } = await renderForm(
      mockRooms[0],
    );

    expect(nameInput).toHaveValue('Conseil de classe');
    await user.clear(nameInput);
    await user.type(nameInput, 'Conseil de classe 3e');
    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests).toEqual([
      {
        method: 'PUT',
        path: '/webconference/rooms/room-1/true',
        body: expect.objectContaining({
          name: 'Conseil de classe 3e',
          guest_link_enabled: true,
          collab: false,
          opener: 'Fake User',
        }),
      },
    ]);
  });

  test('lets the user pick the structure when he has several', async () => {
    mockUserInfoResponse({
      structures: ['d4c3b2a1', 'e5f6a7b8'],
      structureNames: ['Fake School', 'Other School'],
    });
    const { dialog } = await renderForm();

    expect(
      await within(dialog).findByText('Établissement'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Fake School')).toBeInTheDocument();
  });

  test('hides the streaming option without the streaming right', async () => {
    mockUserInfoResponse({ authorizedActions: [] });
    const { dialog } = await renderForm();

    await vi.waitFor(() =>
      expect(
        within(dialog).getByRole('checkbox', {
          name: "Activer la salle d'attente",
        }),
      ).toBeInTheDocument(),
    );
    expect(
      within(dialog).queryByRole('checkbox', { name: /streaming/ }),
    ).not.toBeInTheDocument();
  });
});
