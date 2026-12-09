import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { workflows } from '~/config/workflows';
import { mockUserInfo } from '~/mocks/handlers';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import {
  findAlert,
  findRoomButton,
  findRoomDetails,
  mockUserInfoResponse,
  renderApp,
} from './renderApp';
import { mockRoomsApi } from './roomsApi';

const ENT_LINK_LABEL = 'Lien ENT (participants connectés)';
const GUEST_LINK_LABEL = 'Lien invité (sans compte ENT)';
const ENT_LINK = `${window.location.origin}/webconference/rooms/room-1/join`;

describe('Room links', () => {
  test('shows the ENT link and the guest link of the session', async () => {
    mockRoomsApi();
    renderApp();

    const details = await findRoomDetails('Conseil de classe');
    const entLink = within(details).getByLabelText(ENT_LINK_LABEL);
    expect(entLink).toHaveValue(ENT_LINK);
    expect(entLink).toHaveAttribute('readonly');
    const guestLink = await within(details).findByLabelText(GUEST_LINK_LABEL);
    expect(guestLink).toHaveValue(mockRooms[0].guest_link);
    expect(guestLink).toHaveAccessibleDescription(
      /^Ce lien vaut pour la séance en cours/,
    );
  });

  test('copies a link and confirms it', async () => {
    mockRoomsApi();
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    await user.click(
      await within(details).findByRole('button', {
        name: `Copier le lien – ${GUEST_LINK_LABEL}`,
      }),
    );

    expect(
      await findAlert('Le lien est copié dans le presse-papier.'),
    ).toHaveClass('alert-success');
    await expect(navigator.clipboard.readText()).resolves.toBe(
      mockRooms[0].guest_link,
    );
  });

  test('reports a copy the browser refuses', async () => {
    mockRoomsApi();
    const { user } = renderApp();
    // user-event installs its clipboard when set up: the refusal goes on top of it.
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new DOMException('Denied', 'NotAllowedError'),
    );
    onTestFinished(() => {
      vi.restoreAllMocks();
    });

    const details = await findRoomDetails('Conseil de classe');
    await user.click(
      within(details).getByRole('button', {
        name: `Copier le lien – ${ENT_LINK_LABEL}`,
      }),
    );

    const toast = await findAlert(
      'Une erreur est survenue lors de la copie du lien.',
    );
    expect(toast).toHaveClass('alert-danger');
    expect(toast).toHaveClass('is-dismissible');
  });

  test('regenerates the guest link once confirmed', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    const regenerateButton = await within(details).findByRole('button', {
      name: 'Régénérer le lien',
    });
    await user.click(regenerateButton);
    const dialog = screen.getByRole('dialog', {
      name: 'Régénérer le lien invité ?',
    });
    expect(dialog).toHaveAccessibleDescription(
      /^L'ancien lien cessera aussitôt de fonctionner/,
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Régénérer le lien' }),
    );

    expect(await findAlert('Le nouveau lien invité est prêt.')).toHaveClass(
      'alert-success',
    );
    const guestLink = within(details).getByLabelText(GUEST_LINK_LABEL);
    expect(guestLink).toHaveValue(
      'https://ent.example/webconference/pub/regenerated-1',
    );
    expect(guestLink).toHaveAccessibleDescription(
      /^Ce lien vaut pour la prochaine séance/,
    );
    expect(api.requests).toContainEqual({
      method: 'POST',
      path: '/webconference/rooms/room-1/guest-link',
      body: {},
    });
    // The new link comes with the answer: the list is not reloaded.
    expect(
      api.requests.filter(({ path }) => path === '/webconference/rooms'),
    ).toHaveLength(1);
    await waitFor(() => expect(regenerateButton).toHaveFocus());
  });

  test('keeps the guest link when regenerating is cancelled', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    const regenerateButton = await within(details).findByRole('button', {
      name: 'Régénérer le lien',
    });
    await user.click(regenerateButton);
    await user.click(
      within(
        screen.getByRole('dialog', { name: 'Régénérer le lien invité ?' }),
      ).getByRole('button', { name: 'Annuler' }),
    );

    expect(regenerateButton).toHaveFocus();
    expect(within(details).getByLabelText(GUEST_LINK_LABEL)).toHaveValue(
      mockRooms[0].guest_link,
    );
    expect(api.requests.map(({ path }) => path)).not.toContain(
      '/webconference/rooms/room-1/guest-link',
    );
  });

  test('keeps the guest link when it cannot be regenerated', async () => {
    mockRoomsApi();
    server.use(
      http.post(
        `${baseURL}/rooms/:id/guest-link`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    await user.click(
      await within(details).findByRole('button', {
        name: 'Régénérer le lien',
      }),
    );
    await user.click(
      within(
        screen.getByRole('dialog', { name: 'Régénérer le lien invité ?' }),
      ).getByRole('button', { name: 'Régénérer le lien' }),
    );

    expect(
      await findAlert("Le lien invité n'a pas pu être régénéré."),
    ).toHaveClass('alert-danger');
    expect(within(details).getByLabelText(GUEST_LINK_LABEL)).toHaveValue(
      mockRooms[0].guest_link,
    );
  });

  test('hides the guest link when the platform does not allow public links', async () => {
    mockRoomsApi();
    server.use(
      http.get(`${baseURL}/allowsPublic`, () =>
        HttpResponse.json({ allow_public_link: false }),
      ),
    );
    renderApp();

    const details = await findRoomDetails('Conseil de classe');
    expect(within(details).getByLabelText(ENT_LINK_LABEL)).toHaveValue(
      ENT_LINK,
    );
    await waitFor(() =>
      expect(
        within(details).queryByLabelText(GUEST_LINK_LABEL),
      ).not.toBeInTheDocument(),
    );
    expect(
      within(details).queryByRole('button', { name: 'Régénérer le lien' }),
    ).not.toBeInTheDocument();
  });

  test('shows the guest link without offering to regenerate it to a manager without the guest link right', async () => {
    mockRoomsApi();
    mockUserInfoResponse({
      authorizedActions: mockUserInfo.authorizedActions.filter(
        ({ name }) => name !== workflows.guestLink,
      ),
    });
    renderApp();

    const details = await findRoomDetails('Conseil de classe');
    expect(await within(details).findByLabelText(GUEST_LINK_LABEL)).toHaveValue(
      mockRooms[0].guest_link,
    );
    expect(
      within(details).queryByRole('button', { name: 'Régénérer le lien' }),
    ).not.toBeInTheDocument();
  });

  test('shows no guest link for a room that does not accept guests', async () => {
    mockRoomsApi();
    const { user } = renderApp();

    await user.click(await findRoomButton('Réunion parents-professeurs'));

    const details = await findRoomDetails('Réunion parents-professeurs');
    expect(within(details).getByLabelText(ENT_LINK_LABEL)).toBeInTheDocument();
    expect(
      within(details).queryByLabelText(GUEST_LINK_LABEL),
    ).not.toBeInTheDocument();
  });
});
