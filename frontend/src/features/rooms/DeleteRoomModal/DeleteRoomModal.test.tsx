import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithRooms } from '~/mocks/render';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import { DeleteRoomModal } from './DeleteRoomModal';

const renderModal = () => {
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  renderWithRooms(
    <DeleteRoomModal
      room={mockRooms[0]}
      onClose={onClose}
      onDeleted={onDeleted}
    />,
  );
  const dialog = screen.getByRole('dialog', { name: 'Supprimer la salle ?' });
  return {
    user: userEvent.setup(),
    onClose,
    onDeleted,
    dialog,
    confirmButton: within(dialog).getByRole('button', { name: 'Supprimer' }),
    cancelButton: within(dialog).getByRole('button', { name: 'Annuler' }),
  };
};

const failDeletion = () =>
  server.use(
    http.delete(
      `${baseURL}/rooms/:id`,
      () => new HttpResponse(null, { status: 500 }),
    ),
  );

describe('DeleteRoomModal', () => {
  test('names the room it deletes', () => {
    const { dialog } = renderModal();

    expect(
      within(dialog).getByText(
        'La salle « Conseil de classe » et ses liens seront supprimés définitivement.',
      ),
    ).toBeInTheDocument();
  });

  test('deletes the room once confirmed', async () => {
    const deletedRoomIds: string[] = [];
    server.use(
      http.delete(`${baseURL}/rooms/:id`, ({ params }) => {
        deletedRoomIds.push(params.id as string);
        return HttpResponse.json({});
      }),
    );
    const { user, onClose, onDeleted, confirmButton } = renderModal();

    await user.click(confirmButton);

    await vi.waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(deletedRoomIds).toEqual(['room-1']);
    expect(onClose).not.toHaveBeenCalled();
    expect(
      await screen.findByText('La salle a été supprimée.'),
    ).toBeInTheDocument();
  });

  test('reports a failed deletion and keeps the room', async () => {
    failDeletion();
    const { user, onDeleted, dialog, confirmButton } = renderModal();

    await user.click(confirmButton);

    expect(
      await screen.findByText("La salle n'a pas pu être supprimée."),
    ).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(dialog).toBeInTheDocument();
    expect(confirmButton).toBeEnabled();
  });

  test('replaces the error of a failed retry instead of stacking it', async () => {
    failDeletion();
    const { user, confirmButton } = renderModal();

    await user.click(confirmButton);
    await screen.findByText("La salle n'a pas pu être supprimée.");
    await user.click(confirmButton);

    await vi.waitFor(() => expect(confirmButton).toBeEnabled());
    expect(
      screen.getAllByText("La salle n'a pas pu être supprimée."),
    ).toHaveLength(1);
  });

  test('takes the error away with the canceled confirmation', async () => {
    failDeletion();
    const { user, onClose, confirmButton, cancelButton } = renderModal();

    await user.click(confirmButton);
    await screen.findByText("La salle n'a pas pu être supprimée.");
    await user.click(cancelButton);

    expect(onClose).toHaveBeenCalled();
    await vi.waitFor(
      () =>
        expect(
          screen.queryByText("La salle n'a pas pu être supprimée."),
        ).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
  });
});
