import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithRooms } from '~/mocks/render';
import { mockRoomRecord, mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { RoomsPage } from '~/routes/rooms/RoomsPage';
import { baseURL } from '~/services/api/rooms.service';

const NEW_GUEST_LINK = 'https://ent.example/webconference/pub/token-2';

const regenerate = async () => {
  const user = userEvent.setup();
  renderWithRooms(<RoomsPage />);

  await user.click(
    await screen.findByRole('button', { name: 'Régénérer le lien' }),
  );
  const dialog = screen.getByRole('dialog', {
    name: 'Régénérer le lien invité ?',
  });
  expect(dialog).toHaveAccessibleDescription(
    /^L'ancien lien cessera aussitôt de fonctionner/,
  );
  await user.click(
    within(dialog).getByRole('button', { name: 'Régénérer le lien' }),
  );
};

describe('regenerating the guest link', () => {
  test('shows the new link without reloading the rooms', async () => {
    let listCalls = 0;
    server.use(
      http.get(`${baseURL}/rooms`, () => {
        listCalls += 1;
        return HttpResponse.json(mockRooms);
      }),
      http.post(`${baseURL}/rooms/:id/guest-link`, () =>
        HttpResponse.json({
          ...mockRoomRecord,
          guest_link: NEW_GUEST_LINK,
          guest_link_state: 'next',
        }),
      ),
    );

    await regenerate();

    expect(
      await screen.findByText('Le nouveau lien invité est prêt.'),
    ).toBeInTheDocument();
    const guestLink = screen.getByLabelText('Lien invité (sans compte ENT)');
    expect(guestLink).toHaveValue(NEW_GUEST_LINK);
    expect(guestLink).toHaveAccessibleDescription(
      /^Ce lien vaut pour la prochaine séance/,
    );
    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(listCalls).toBe(1);
  });

  test('gives the focus back to its button when cancelled', async () => {
    const user = userEvent.setup();
    renderWithRooms(<RoomsPage />);

    const regenerateButton = await screen.findByRole('button', {
      name: 'Régénérer le lien',
    });
    await user.click(regenerateButton);
    await user.click(
      within(
        screen.getByRole('dialog', { name: 'Régénérer le lien invité ?' }),
      ).getByRole('button', { name: 'Annuler' }),
    );

    expect(regenerateButton).toHaveFocus();
  });

  test('keeps the link when the dialog is confirmed while it fades out after a cancel', async () => {
    const user = userEvent.setup();
    let regenerateCalls = 0;
    server.use(
      http.post(`${baseURL}/rooms/:id/guest-link`, () => {
        regenerateCalls += 1;
        return HttpResponse.json(mockRoomRecord);
      }),
    );
    renderWithRooms(<RoomsPage />);

    await user.click(
      await screen.findByRole('button', { name: 'Régénérer le lien' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Régénérer le lien invité ?',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    // The dialog is still on screen while it fades out.
    await user.click(within(dialog).getByTestId('confirmation-modal-confirm'));

    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(regenerateCalls).toBe(0);
  });

  test('reports a failed regeneration', async () => {
    server.use(
      http.post(
        `${baseURL}/rooms/:id/guest-link`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );

    await regenerate();

    expect(
      await screen.findByText("Le lien invité n'a pas pu être régénéré."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Lien invité (sans compte ENT)')).toHaveValue(
      mockRoomRecord.guest_link,
    );
  });
});
