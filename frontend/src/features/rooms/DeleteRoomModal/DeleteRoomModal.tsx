import { useToast } from '@edifice.io/react';
import { IconDelete } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';
import { ERROR_TOAST_OPTIONS } from '~/config/toast';
import { ConfirmationModal } from '~/features/rooms/ConfirmationModal/ConfirmationModal';
import { useDeleteRoom } from '~/services/queries/rooms.queries';

type DeleteRoomModalProps = {
  roomId: string;
  onClose: () => void;
  onDeleted: () => void;
};

export const DeleteRoomModal = ({
  roomId,
  onClose,
  onDeleted,
}: DeleteRoomModalProps) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const deleteRoom = useDeleteRoom();

  const handleConfirm = () =>
    deleteRoom.mutate(roomId, {
      onSuccess: onDeleted,
      onError: () =>
        toast.error(t('webconference.room.delete.error'), ERROR_TOAST_OPTIONS),
    });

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
      onCancel={onClose}
    >
      {t('webconference.room.delete.confirmation')}
    </ConfirmationModal>
  );
};
