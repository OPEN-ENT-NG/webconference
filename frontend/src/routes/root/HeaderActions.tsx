import { CreateRoomButton } from '~/features/rooms/CreateRoomButton/CreateRoomButton';
import { CreateRoomButtonSkeleton } from '~/features/rooms/CreateRoomButton/CreateRoomButtonSkeleton';
import { useSortedRooms } from '~/hooks/useSortedRooms';

export const HeaderActions = () => {
  const { data: rooms, isPending } = useSortedRooms();

  if (isPending) return <CreateRoomButtonSkeleton />;

  // Without any room, the empty screen carries the creation button instead.
  if (!rooms?.length) return null;

  return <CreateRoomButton variant="outline" />;
};
