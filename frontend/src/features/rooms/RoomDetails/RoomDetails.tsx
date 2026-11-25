import { Badge, Heading } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { RoomActionsMenu } from '~/features/rooms/RoomActionsMenu/RoomActionsMenu';
import { RoomInviteLinks } from '~/features/rooms/RoomInviteLinks/RoomInviteLinks';
import { RoomSessionActions } from '~/features/rooms/RoomSessionActions/RoomSessionActions';
import { useRoomRights } from '~/hooks/useRoomRights';
import { useUserStructures } from '~/hooks/useUserStructures';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';

const TITLE_ID = 'room-details-title';

export const RoomDetails = ({ room }: { room: Room }) => {
  const { t } = useTranslation('webconference');
  const { canCreate } = useWorkflowRights();
  const { canManage, canContrib } = useRoomRights(room);
  const { hasSeveralStructures, getStructureName } = useUserStructures();
  const isActive = hasActiveSession(room);

  const metadata = [
    hasSeveralStructures && getStructureName(room.structure),
    room.allow_waiting_room && t('webconference.room.waiting.room.enabled'),
    isActive &&
      room.opener &&
      t('webconference.opened.by.user', { name: room.opener }),
    t('webconference.sessions.count', { count: room.sessions }),
  ].filter(Boolean);

  return (
    <section
      aria-labelledby={TITLE_ID}
      className="d-flex flex-column gap-24 py-24 p-lg-32"
    >
      <div className="d-flex flex-column gap-8">
        <div className="d-flex align-items-start justify-content-between gap-16">
          <Heading
            id={TITLE_ID}
            level="h2"
            headingStyle="h2"
            className="text-break"
          >
            {room.name}
          </Heading>
          {canManage && canCreate && <RoomActionsMenu room={room} />}
        </div>
        <div className="d-flex flex-wrap align-items-center gap-8">
          {isActive ? (
            <Badge variant={{ type: 'status', level: 'success' }}>
              {t('webconference.session.active')}
            </Badge>
          ) : (
            <Badge variant={{ type: 'chip' }}>
              {t('webconference.session.none')}
            </Badge>
          )}
          <span className="small text-gray-700">{metadata.join(' · ')}</span>
        </div>
      </div>
      {canContrib && <RoomSessionActions room={room} />}
      <div className="d-flex flex-column gap-16 border-top pt-24">
        <Heading level="h3" headingStyle="h4">
          {t('webconference.attendee.invite')}
        </Heading>
        <RoomInviteLinks room={room} />
      </div>
    </section>
  );
};
