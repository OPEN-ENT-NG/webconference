import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithRooms } from '~/mocks/render';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import { DeleteRoomModal } from './DeleteRoomModal';

const renderModal = () => {
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  renderWithRooms(
    <DeleteRoomModal roomId="room-1" onClose={onClose} onDeleted={onDeleted} />,
  );
  const dialog = screen.getByRole('dialog', { name: 'Supprimer la salle ?' });
  return {
    user: userEvent.setup(),
    onClose,
    onDeleted,
    dialog,
    confirmButton: within(dialog).getByRole('button', { name: 'Supprimer' }),
  };
};

describe('DeleteRoomModal', () => {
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
  });

  test('reports a failed deletion and keeps the room', async () => {
    server.use(
      http.delete(
        `${baseURL}/rooms/:id`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, onDeleted, dialog, confirmButton } = renderModal();

    await user.click(confirmButton);

    expect(
      await screen.findByText("La salle n'a pas pu être supprimée."),
    ).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(dialog).toBeInTheDocument();
    expect(confirmButton).toBeEnabled();
  });
});
