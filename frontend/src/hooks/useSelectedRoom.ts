import { useRoomSelection } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { Room } from '~/models/room';

// Selection is kept by id, so it survives refetches and falls back to the first room.
export const useSelectedRoom = (rooms: Room[]) => {
  const { selectedRoomId, selectRoom } = useRoomSelection();
  const selectedRoom =
    rooms.find(({ id }) => id === selectedRoomId) ?? rooms[0];

  return { selectedRoom, selectRoom };
};
