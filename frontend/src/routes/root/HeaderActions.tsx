import { CreateRoomButton } from '~/features/rooms/CreateRoomButton/CreateRoomButton';
import { useSortedRooms } from '~/hooks/useSortedRooms';

export const HeaderActions = () => {
  const { data: rooms } = useSortedRooms();

  // Without any room, the empty screen carries the creation button instead.
  if (!rooms?.length) return null;

  return <CreateRoomButton variant="outline" />;
};
