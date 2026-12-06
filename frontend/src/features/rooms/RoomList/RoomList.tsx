import { Heading, useBreakpoint } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { RoomCard } from '~/features/rooms/RoomCard/RoomCard';
import { useUserStructures } from '~/hooks/useUserStructures';
import { Room } from '~/models/room';

type RoomListProps = {
  rooms: Room[];
  selectedRoomId: string;
  onSelect: (roomId: string) => void;
};

export const ROOM_LIST_TITLE_ID = 'room-list-title';

export const RoomList = ({
  rooms,
  selectedRoomId,
  onSelect,
}: RoomListProps) => {
  const { t } = useTranslation('webconference');
  const { lg } = useBreakpoint();
  const { hasSeveralStructures, getStructureName } = useUserStructures();

  return (
    <div data-testid="room-list" className="d-flex flex-column gap-12">
      {/* Focusable so the focus can land here once the room it was on is deleted.
          The mockups set it in the body font, which `body` brings back on the heading. */}
      <Heading
        id={ROOM_LIST_TITLE_ID}
        data-testid="room-list-title"
        level="h2"
        headingStyle="h6"
        className="body small fs-6 fw-bold"
        tabIndex={-1}
      >
        {t('webconference.rooms.mine', { count: rooms.length })}
      </Heading>
      {/* Above the details on small screens, the cards scroll sideways to keep the details in sight. */}
      <ul
        data-testid="room-list-items"
        aria-labelledby={ROOM_LIST_TITLE_ID}
        className={`list-unstyled d-flex gap-12 m-0 ${lg ? 'flex-column' : 'overflow-x-auto'}`}
      >
        {rooms.map((room) => (
          <li
            key={room.id}
            data-testid="room-list-item"
            className={lg ? undefined : 'flex-shrink-0 mw-100'}
          >
            <RoomCard
              room={room}
              isSelected={room.id === selectedRoomId}
              structureName={
                hasSeveralStructures
                  ? getStructureName(room.structure)
                  : undefined
              }
              onSelect={onSelect}
            />
          </li>
        ))}
      </ul>
    </div>
  );
};
