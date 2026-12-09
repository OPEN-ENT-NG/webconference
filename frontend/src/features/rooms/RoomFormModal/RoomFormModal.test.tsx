import { useEdificeClient } from '@edifice.io/react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { ReactNode } from 'react';
import { workflows } from '~/config/workflows';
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

const withoutGuestLinkRight = mockUserInfo.authorizedActions.filter(
  ({ name }) => name !== workflows.guestLink,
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
      name: room ? 'Modifier' : 'Créer la salle',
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
    expect(nameInput).toHaveFocus();
    expect(nameInput).toHaveAttribute('maxlength', '50');
    expect(within(dialog).getByText('0 / 50')).toBeInTheDocument();
    expect(submitButton).toBeEnabled();
  });

  test('creates the room once named', async () => {
    const requests = recordRoomRequests();
    const { user, dialog, onClose, nameInput, submitButton } =
      await renderForm();

    await user.type(nameInput, '  ');
    await user.click(submitButton);
    expect(
      await within(dialog).findByText('Saisissez le nom de la salle.'),
    ).toBeInTheDocument();
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(requests).toEqual([]);

    await user.type(nameInput, 'Atelier');
    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(
      await screen.findByText('La salle a été créée.'),
    ).toBeInTheDocument();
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

  test('explains that the room could not be created and keeps the form open', async () => {
    server.use(
      http.post(
        `${baseURL}/rooms/:isPublic`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, onClose, nameInput, submitButton } = await renderForm();

    await user.type(nameInput, 'Atelier');
    await user.click(submitButton);

    expect(
      await screen.findByText("La salle n'a pas pu être créée."),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('creates a room outside any structure for a user attached to none', async () => {
    mockUserInfoResponse({ structures: [], structureNames: [] });
    const requests = recordRoomRequests();
    const { user, onClose, nameInput, submitButton } = await renderForm();

    await user.type(nameInput, 'Atelier');
    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests[0].body).toMatchObject({ structure: null });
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

  test('hides the guest link option without the guest link right', async () => {
    mockUserInfoResponse({ authorizedActions: withoutGuestLinkRight });
    const { dialog } = await renderForm();

    await vi.waitFor(() =>
      expect(
        within(dialog).getByRole('checkbox', {
          name: "Activer la salle d'attente",
        }),
      ).toBeInTheDocument(),
    );
    expect(
      within(dialog).queryByRole('checkbox', { name: /lien invité/ }),
    ).not.toBeInTheDocument();
  });

  test('keeps the guest link of a room edited without the guest link right', async () => {
    mockUserInfoResponse({ authorizedActions: withoutGuestLinkRight });
    const requests = recordRoomRequests();
    const { user, onClose, submitButton } = await renderForm(mockRooms[0]);

    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests[0].path).toBe(`${baseURL}/rooms/room-1/true`);
  });

  test('requires the streaming link and key when streaming is enabled', async () => {
    const requests = recordRoomRequests();
    const { user, dialog, onClose, nameInput, submitButton } =
      await renderForm();

    await user.type(nameInput, 'Atelier');
    await user.click(
      within(dialog).getByRole('checkbox', {
        name: 'Activer le streaming',
      }),
    );
    await user.click(submitButton);

    expect(
      await within(dialog).findByText('Saisissez le lien de diffusion.'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Saisissez la clé de diffusion.'),
    ).toBeInTheDocument();
    expect(requests).toEqual([]);

    await user.type(
      within(dialog).getByLabelText(/Lien de diffusion/),
      'rtmp://peertube.example/live',
    );
    await user.type(within(dialog).getByLabelText(/Clé de diffusion/), 'key');
    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  test('masks the stream key until the user shows it', async () => {
    const { user, dialog } = await renderForm();

    await user.click(
      within(dialog).getByRole('checkbox', { name: 'Activer le streaming' }),
    );

    const keyInput = within(dialog).getByLabelText(/Clé de diffusion/);
    const toggle = within(dialog).getByRole('button', {
      name: 'Afficher la clé de diffusion',
      pressed: false,
    });
    expect(keyInput).toHaveAttribute('type', 'password');

    await user.click(toggle);
    expect(keyInput).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');

    await user.click(toggle);
    expect(keyInput).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  test('saves a streamed room for a manager without the streaming right', async () => {
    mockUserInfoResponse({ authorizedActions: [] });
    const requests = recordRoomRequests();
    const { user, onClose, submitButton } = await renderForm({
      ...mockRooms[0],
      allow_streaming: true,
      streaming_link: 'rtmp://peertube.example/live',
      streaming_key: 'key',
    });

    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests[0].body).toMatchObject({
      allow_streaming: true,
      streaming_link: 'rtmp://peertube.example/live',
      streaming_key: 'key',
    });
  });

  test('refuses a streaming link outside the allowed platforms', async () => {
    const requests = recordRoomRequests();
    const { user, dialog, onClose, nameInput, submitButton } =
      await renderForm();

    await user.type(nameInput, 'Atelier');
    await user.click(
      within(dialog).getByRole('checkbox', {
        name: 'Activer le streaming',
      }),
    );
    await user.type(
      within(dialog).getByLabelText(/Lien de diffusion/),
      'rtmp://stream.example/live',
    );
    await user.type(within(dialog).getByLabelText(/Clé de diffusion/), 'key');
    await user.click(submitButton);

    expect(
      await screen.findByText(
        "Le lien de diffusion saisi n'est pas un lien autorisé.",
      ),
    ).toBeInTheDocument();
    expect(requests).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('refuses a streaming key that would change the stream address', async () => {
    const requests = recordRoomRequests();
    const { user, dialog, onClose, nameInput, submitButton } =
      await renderForm();

    await user.type(nameInput, 'Atelier');
    await user.click(
      within(dialog).getByRole('checkbox', {
        name: 'Activer le streaming',
      }),
    );
    await user.type(
      within(dialog).getByLabelText(/Lien de diffusion/),
      'rtmp://peertube.example/live',
    );
    await user.type(
      within(dialog).getByLabelText(/Clé de diffusion/),
      'key?redirect=1',
    );
    await user.click(submitButton);

    expect(
      await screen.findByText(
        'La clé de diffusion ne peut contenir que des lettres, des chiffres, « - » et « _ ».',
      ),
    ).toBeInTheDocument();
    expect(requests).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('keeps an edited room without structure out of any structure', async () => {
    const requests = recordRoomRequests();
    const { user, onClose, submitButton } = await renderForm({
      ...mockRooms[0],
      structure: null,
    });

    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests[0].body).toMatchObject({ structure: null });
  });

  test('explains that the room could not be updated and keeps the form open', async () => {
    server.use(
      http.put(
        `${baseURL}/rooms/:id/:isPublic`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, onClose, submitButton } = await renderForm(mockRooms[0]);

    await user.click(submitButton);

    expect(
      await screen.findByText("La salle n'a pas pu être modifiée."),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('takes the error of a failed save away with the closed form', async () => {
    server.use(
      http.put(
        `${baseURL}/rooms/:id/:isPublic`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, dialog, onClose, submitButton } = await renderForm(
      mockRooms[0],
    );

    await user.click(submitButton);
    await screen.findByText("La salle n'a pas pu être modifiée.");
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    expect(onClose).toHaveBeenCalled();
    await vi.waitFor(
      () =>
        expect(
          screen.queryByText("La salle n'a pas pu être modifiée."),
        ).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
  });

  test('updates an existing room without sending its session state', async () => {
    const requests = recordRoomRequests();
    const { user, onClose, nameInput, submitButton } = await renderForm(
      mockRooms[0],
    );

    expect(nameInput).toHaveValue('Conseil de classe');
    await user.clear(nameInput);
    await user.type(nameInput, 'Conseil de classe 3e');
    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(
      await screen.findByText(
        'Les modifications de la salle sont enregistrées.',
      ),
    ).toBeInTheDocument();
    expect(requests).toEqual([
      {
        method: 'PUT',
        path: '/webconference/rooms/room-1/true',
        body: expect.objectContaining({
          name: 'Conseil de classe 3e',
          guest_link_enabled: true,
        }),
      },
    ]);
    expect(requests[0].body).not.toHaveProperty('collab');
    expect(requests[0].body).not.toHaveProperty('opener');
  });

  test('lets the user pick the structure when he has several', async () => {
    mockUserInfoResponse({
      structures: ['d4c3b2a1', 'e5f6a7b8'],
      structureNames: ['Fake School', 'Other School'],
    });
    const { dialog } = await renderForm();

    expect(
      await within(dialog).findByRole('combobox', { name: 'Établissement' }),
    ).toHaveTextContent('Fake School');
  });

  test('creates the room in the structure the user picks', async () => {
    mockUserInfoResponse({
      structures: ['d4c3b2a1', 'e5f6a7b8'],
      structureNames: ['Fake School', 'Other School'],
    });
    const requests = recordRoomRequests();
    const { user, dialog, onClose, nameInput, submitButton } =
      await renderForm();

    await user.click(
      await within(dialog).findByRole('combobox', { name: 'Établissement' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Other School' }),
    );
    await user.type(nameInput, 'Atelier');
    await user.click(submitButton);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests[0].body).toMatchObject({ structure: 'e5f6a7b8' });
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
