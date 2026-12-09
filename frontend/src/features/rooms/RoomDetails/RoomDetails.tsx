import { Flex, Heading } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { RoomActionsMenu } from '~/features/rooms/RoomActionsMenu/RoomActionsMenu';
import { RoomInviteLinks } from '~/features/rooms/RoomInviteLinks/RoomInviteLinks';
import { RoomSessionActions } from '~/features/rooms/RoomSessionActions/RoomSessionActions';
import { useRoomRights } from '~/hooks/useRoomRights';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';
import styles from './RoomDetails.module.css';
import { SessionBadge } from './SessionBadge';
import { useRoomMetadata } from './useRoomMetadata';

export const ROOM_DETAILS_TITLE_ID = 'room-details-title';

export const RoomDetails = ({ room }: { room: Room }) => {
  const { t } = useTranslation('webconference');
  const { canCreate } = useWorkflowRights();
  const { canManage, canContrib } = useRoomRights(room);
  const metadata = useRoomMetadata(room);
  const isActive = hasActiveSession(room);

  return (
    <Flex
      as="section"
      data-testid="room-details"
      aria-labelledby={ROOM_DETAILS_TITLE_ID}
      direction="column"
      gap="24"
      className={styles.details}
    >
      <Flex direction="column" gap="16">
        <Flex align="start" gap="12">
          <div className={styles.summary}>
            {/* Focusable so a room chosen in the stacked list moves the focus to its details. */}
            <Heading
              id={ROOM_DETAILS_TITLE_ID}
              data-testid="room-details-title"
              level="h2"
              headingStyle="h3"
              tabIndex={-1}
              className={styles.title}
            >
              {room.name}
            </Heading>
            <p data-testid="room-details-metadata" className={styles.metadata}>
              {metadata}
            </p>
            <SessionBadge isActive={isActive} />
          </div>
          {canManage && canCreate && <RoomActionsMenu room={room} />}
        </Flex>
        {canContrib && <RoomSessionActions room={room} />}
        {isActive && room.opener && (
          <p data-testid="room-details-opener" className={styles.opener}>
            {t('webconference.session.started.by', { name: room.opener })}
          </p>
        )}
      </Flex>
      <Flex
        data-testid="room-details-links"
        direction="column"
        gap="16"
        className={styles.links}
      >
        <Heading
          data-testid="room-details-links-title"
          level="h3"
          headingStyle="h4"
        >
          {isActive
            ? t('webconference.attendee.invite')
            : t('webconference.room.links')}
        </Heading>
        <RoomInviteLinks room={room} />
      </Flex>
    </Flex>
  );
};
