import { Flex, Heading } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { RoomCard } from '~/features/rooms/RoomCard/RoomCard';
import { useUserStructures } from '~/hooks/useUserStructures';
import { Room } from '~/models/room';
import styles from './RoomList.module.css';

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
  const { hasSeveralStructures, getStructureName } = useUserStructures();

  return (
    <Flex data-testid="room-list" direction="column" gap="12">
      {/* Focusable so the focus can land here once the room it was on is deleted. */}
      <Heading
        id={ROOM_LIST_TITLE_ID}
        data-testid="room-list-title"
        level="h2"
        headingStyle="h6"
        className={styles.title}
        tabIndex={-1}
      >
        {t('webconference.rooms.mine', { count: rooms.length })}
      </Heading>
      <Flex
        as="ul"
        data-testid="room-list-items"
        aria-labelledby={ROOM_LIST_TITLE_ID}
        gap="12"
        className={styles.items}
      >
        {rooms.map((room) => (
          <li
            key={room.id}
            data-testid="room-list-item"
            className={styles.item}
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
      </Flex>
    </Flex>
  );
};
