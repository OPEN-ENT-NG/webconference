import { ConfirmModal, useToast } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { useDeleteRoom } from '~/services/queries/rooms.queries';

type DeleteRoomModalProps = {
  roomId: string;
  onClose: () => void;
};

export const DeleteRoomModal = ({ roomId, onClose }: DeleteRoomModalProps) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const deleteRoom = useDeleteRoom();

  const handleConfirm = () => {
    if (deleteRoom.isPending) return;
    deleteRoom.mutate(roomId, {
      onSuccess: onClose,
      onError: () => toast.error(t('webconference.room.delete.error')),
    });
  };

  return (
    <ConfirmModal
      id="delete-room-modal"
      isOpen
      header={t('webconference.delete')}
      body={t('webconference.room.delete.confirmation')}
      okText={t('webconference.delete')}
      koText={t('webconference.cancel')}
      onSuccess={handleConfirm}
      onCancel={onClose}
    />
  );
};
