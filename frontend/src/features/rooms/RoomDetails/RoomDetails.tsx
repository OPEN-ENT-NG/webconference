import { Heading } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { RoomActionsMenu } from '~/features/rooms/RoomActionsMenu/RoomActionsMenu';
import { RoomInviteLinks } from '~/features/rooms/RoomInviteLinks/RoomInviteLinks';
import { RoomSessionActions } from '~/features/rooms/RoomSessionActions/RoomSessionActions';
import { useRoomRights } from '~/hooks/useRoomRights';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';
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
    <section
      data-testid="room-details"
      aria-labelledby={ROOM_DETAILS_TITLE_ID}
      className="d-flex flex-column gap-24 py-16 ps-lg-64 pe-lg-48"
    >
      <div className="d-flex flex-column gap-16">
        <div className="d-flex align-items-start gap-12">
          <div className="d-flex flex-column align-items-start gap-4 flex-fill overflow-hidden">
            {/* Focusable so a room chosen in the stacked list moves the focus to its details. */}
            <Heading
              id={ROOM_DETAILS_TITLE_ID}
              data-testid="room-details-title"
              level="h2"
              headingStyle="h3"
              tabIndex={-1}
              className="text-break"
            >
              {room.name}
            </Heading>
            <p
              data-testid="room-details-metadata"
              className="small text-gray-700 mb-0"
            >
              {metadata}
            </p>
            <SessionBadge isActive={isActive} />
          </div>
          {canManage && canCreate && <RoomActionsMenu room={room} />}
        </div>
        {canContrib && <RoomSessionActions room={room} />}
        {isActive && room.opener && (
          <p data-testid="room-details-opener" className="mb-0">
            {t('webconference.session.started.by', { name: room.opener })}
          </p>
        )}
      </div>
      <div
        data-testid="room-details-links"
        className="d-flex flex-column gap-16 border-top pt-24"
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
      </div>
    </section>
  );
};
