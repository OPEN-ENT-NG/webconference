import { Button } from '@edifice.io/react';
import { IconVideo } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';
import { EndSessionModal } from '~/features/rooms/EndSessionModal/EndSessionModal';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';
import { useEndSession } from './useEndSession';
import { useRoomStreaming } from './useRoomStreaming';
import { useStartSession } from './useStartSession';

export const RoomSessionActions = ({ room }: { room: Room }) => {
  const { t } = useTranslation('webconference');
  const streaming = useRoomStreaming();
  const { startSession, isStarting } = useStartSession({
    // The meeting is created with the room's stream URL.
    onJoined: ({ id, allow_streaming }) =>
      streaming.setStreaming(id, allow_streaming),
  });
  const { requestEnd, isChecking, meetingInfo, confirmEnd, cancelEnd } =
    useEndSession();
  const isActive = hasActiveSession(room);

  return (
    <div className="d-flex flex-wrap gap-12">
      <Button
        leftIcon={<IconVideo />}
        isLoading={isStarting}
        disabled={isStarting}
        onClick={() => startSession(room)}
      >
        {isActive
          ? t('webconference.session.join')
          : t('webconference.session.start')}
      </Button>
      {isActive && room.allow_streaming && (
        <Button
          variant="outline"
          isLoading={streaming.isToggling}
          disabled={streaming.isToggling}
          onClick={() => streaming.toggleStreaming(room.id)}
        >
          {streaming.isStreaming(room.id)
            ? t('webconference.room.streaming.stop')
            : t('webconference.room.streaming.start')}
        </Button>
      )}
      {isActive && (
        <Button
          color="danger"
          variant="outline"
          isLoading={isChecking}
          disabled={isChecking}
          onClick={() => requestEnd(room)}
        >
          {t('webconference.session.end')}
        </Button>
      )}
      <EndSessionModal
        meetingInfo={meetingInfo}
        onConfirm={confirmEnd}
        onCancel={cancelEnd}
      />
    </div>
  );
};
