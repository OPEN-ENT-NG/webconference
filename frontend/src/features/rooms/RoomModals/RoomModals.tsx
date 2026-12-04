import { DeleteRoomModal } from '~/features/rooms/DeleteRoomModal/DeleteRoomModal';
import { InviteRoomModal } from '~/features/rooms/InviteRoomModal/InviteRoomModal';
import { RoomFormModal } from '~/features/rooms/RoomFormModal/RoomFormModal';
import { useRoomModals } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { ShareRoomModal } from '~/features/rooms/ShareRoomModal/ShareRoomModal';
import { Room } from '~/models/room';

export const RoomModals = ({ selectedRoom }: { selectedRoom?: Room }) => {
  const { openedModal, closeModal, closeModalOnDeletedRoom } = useRoomModals();

  if (openedModal === 'create') {
    return <RoomFormModal onClose={closeModal} />;
  }
  if (!selectedRoom) return null;

  switch (openedModal) {
    case 'edit':
      return <RoomFormModal room={selectedRoom} onClose={closeModal} />;
    case 'share':
      return <ShareRoomModal room={selectedRoom} onClose={closeModal} />;
    case 'invite':
      return <InviteRoomModal room={selectedRoom} onClose={closeModal} />;
    case 'delete':
      return (
        <DeleteRoomModal
          roomId={selectedRoom.id}
          onClose={closeModal}
          onDeleted={() => closeModalOnDeletedRoom(selectedRoom.id)}
        />
      );
    default:
      return null;
  }
};
