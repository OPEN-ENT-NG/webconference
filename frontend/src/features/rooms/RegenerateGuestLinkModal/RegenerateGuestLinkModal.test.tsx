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
  const dialog = screen.getByRole('dialog');
  expect(
    within(dialog).getByText(/L'ancien lien cessera aussitôt de fonctionner/),
  ).toBeInTheDocument();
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
    expect(screen.getByLabelText('Lien invité')).toHaveValue(NEW_GUEST_LINK);
    expect(
      screen.getByText(/Ce lien vaut pour la prochaine séance/),
    ).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(listCalls).toBe(1);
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
    expect(screen.getByLabelText('Lien invité')).toHaveValue(
      mockRoomRecord.guest_link,
    );
  });
});
