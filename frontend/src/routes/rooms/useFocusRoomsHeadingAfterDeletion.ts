import { useEffect } from 'react';
import { ROOMS_EMPTY_TITLE_ID } from '~/config/headings';
import { ROOM_LIST_TITLE_ID } from '~/features/rooms/RoomList/RoomList';
import { useDeletedRoom } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { Room } from '~/models/room';

// The confirmation may close before or after the refetched list shows up: the focus waits for
// the deleted room to leave the list, then goes to its heading, or to the empty screen's.
export const useFocusRoomsHeadingAfterDeletion = (
  rooms: Room[] | undefined,
) => {
  const { deletedRoomId, clearDeletedRoom } = useDeletedRoom();

  useEffect(() => {
    if (
      !deletedRoomId ||
      !rooms ||
      rooms.some(({ id }) => id === deletedRoomId)
    )
      return;
    (
      document.getElementById(ROOM_LIST_TITLE_ID) ??
      document.getElementById(ROOMS_EMPTY_TITLE_ID)
    )?.focus();
    clearDeletedRoom();
  }, [rooms, deletedRoomId, clearDeletedRoom]);
};
