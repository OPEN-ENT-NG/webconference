import { RoomCard } from '~/features/rooms/RoomCard/RoomCard';
import { useUserStructures } from '~/hooks/useUserStructures';
import { Room } from '~/models/room';

type RoomListProps = {
  rooms: Room[];
  selectedRoomId: string;
  onSelect: (roomId: string) => void;
};

export const RoomList = ({
  rooms,
  selectedRoomId,
  onSelect,
}: RoomListProps) => {
  const { hasSeveralStructures, getStructureName } = useUserStructures();

  return (
    <ul className="list-unstyled d-flex flex-column gap-12 m-0">
      {rooms.map((room) => {
        const isSelected = room.id === selectedRoomId;
        return (
          <li key={room.id} aria-current={isSelected ? 'true' : undefined}>
            <RoomCard
              room={room}
              isSelected={isSelected}
              structureName={
                hasSeveralStructures
                  ? getStructureName(room.structure)
                  : undefined
              }
              onSelect={onSelect}
            />
          </li>
        );
      })}
    </ul>
  );
};
