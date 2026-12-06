import { IconDelete } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';
import { ConfirmationModal } from '~/features/rooms/ConfirmationModal/ConfirmationModal';
import { useActionToast } from '~/hooks/useActionToast';
import { Room } from '~/models/room';
import { useDeleteRoom } from '~/services/queries/rooms.queries';

type DeleteRoomModalProps = {
  room: Room;
  onClose: () => void;
  onDeleted: () => void;
};

export const DeleteRoomModal = ({
  room,
  onClose,
  onDeleted,
}: DeleteRoomModalProps) => {
  const { t } = useTranslation('webconference');
  const toast = useActionToast('room-delete');
  const deleteRoom = useDeleteRoom();

  const handleConfirm = () =>
    deleteRoom.mutate(room.id, {
      onSuccess: () => {
        toast.success(t('webconference.room.delete.success'));
        onDeleted();
      },
      onError: () => toast.error(t('webconference.room.delete.error')),
    });

  const handleCancel = () => {
    toast.clearError();
    onClose();
  };

  return (
    <ConfirmationModal
      id="delete-room-modal"
      data-testid="delete-room-modal"
      isOpen
      title={t('webconference.room.delete.title')}
      confirmLabel={t('webconference.delete')}
      confirmIcon={<IconDelete />}
      isDestructive
      isConfirming={deleteRoom.isPending}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
    >
      {t('webconference.room.delete.confirmation.named', { name: room.name })}
    </ConfirmationModal>
  );
};
