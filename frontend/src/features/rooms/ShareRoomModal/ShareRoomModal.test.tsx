import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithRooms } from '~/mocks/render';
import { server } from '~/mocks/server';
import { mockShareMapping } from '~/mocks/share';
import { RoomsPage } from '~/routes/rooms/RoomsPage';
import { baseURL } from '~/services/api/rooms.service';

const countRequests = (path: string) => {
  const calls = { count: 0 };
  server.use(
    http.get(path, () => {
      calls.count += 1;
      return HttpResponse.json([]);
    }),
  );
  return calls;
};

const openShareModal = async () => {
  const user = userEvent.setup();
  renderWithRooms(<RoomsPage />);

  await user.click(
    await screen.findByRole('button', { name: 'Actions sur la salle' }),
  );
  await user.click(screen.getByRole('menuitem', { name: 'Partager' }));
  const dialog = await screen.findByRole('dialog');
  // The rows show once the room shares are loaded.
  await within(dialog).findByRole('row', { name: /Paul Martin/ });
  return { user, dialog };
};

// One checkbox per right, in the order of the columns: moderation, then management.
const getRightCheckboxes = (row: HTMLElement) =>
  within(row).getAllByRole('checkbox');

describe('ShareRoomModal', () => {
  test('shows the moderation and management rights only, from the room shares', async () => {
    const { dialog } = await openShareModal();

    const headers = within(dialog)
      .getAllByRole('columnheader')
      .map((header) => header.textContent);
    expect(headers).toEqual(expect.arrayContaining(['contrib', 'manager']));
    expect(headers).not.toContain('read');
    expect(headers).not.toContain('publish');
    expect(headers).not.toContain('comment');

    // The current user created the room.
    expect(within(dialog).getByText('share.me')).toBeInTheDocument();
    const sharedRow = within(dialog).getByRole('row', { name: /Paul Martin/ });
    getRightCheckboxes(sharedRow).forEach((box) => expect(box).toBeChecked());
  });

  test('gives the moderation right to a new recipient and saves through the module routes', async () => {
    let savedShares: unknown;
    server.use(
      http.put(`${baseURL}/share/resource/:id`, async ({ request, params }) => {
        savedShares = { roomId: params.id, body: await request.json() };
        return HttpResponse.json({});
      }),
    );
    const { user, dialog } = await openShareModal();
    const rightsCalls = countRequests(`${baseURL}/rooms/rights/all`);

    await user.type(within(dialog).getByRole('combobox'), 'Marie');
    await user.click(
      await within(dialog).findByRole(
        'menuitem',
        { name: /Marie Dupont/ },
        { timeout: 3000 },
      ),
    );
    const [contrib, manager] = getRightCheckboxes(
      within(dialog).getByRole('row', { name: /Marie Dupont/ }),
    );
    expect(contrib).toBeChecked();
    expect(manager).not.toBeChecked();

    await user.click(within(dialog).getByRole('button', { name: 'share' }));

    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(savedShares).toEqual({
      roomId: 'room-1',
      body: {
        users: {
          'user-2': mockShareMapping['webconference.contrib'],
          'user-3': [
            ...mockShareMapping['webconference.contrib'],
            ...mockShareMapping['webconference.manager'],
          ],
        },
        groups: {},
        bookmarks: {},
      },
    });
    await vi.waitFor(() => expect(rightsCalls.count).toBe(1));
  });

  test('reloads the rooms once closed', async () => {
    const { user, dialog } = await openShareModal();
    const rightsCalls = countRequests(`${baseURL}/rooms/rights/all`);
    const listCalls = countRequests(`${baseURL}/rooms`);

    await user.click(
      within(dialog).getByRole('button', { name: 'explorer.cancel' }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await vi.waitFor(() => expect(rightsCalls.count).toBe(1));
    await vi.waitFor(() => expect(listCalls.count).toBe(1), { timeout: 3000 });
  });
});
