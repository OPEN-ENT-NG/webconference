import { ButtonBeta, Flex } from '@edifice.io/react';
import {
  IconPlay,
  IconRecordStop,
  IconRecordVideo,
} from '@edifice.io/react/icons';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { EndSessionModal } from '~/features/rooms/EndSessionModal/EndSessionModal';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';
import styles from './RoomSessionActions.module.css';
import { useEndSession } from './useEndSession';
import { useRoomStreaming } from './useRoomStreaming';
import { useStartSession } from './useStartSession';

export const RoomSessionActions = ({ room }: { room: Room }) => {
  const { t } = useTranslation('webconference');
  const streaming = useRoomStreaming(room);
  const { startSession, isStarting } = useStartSession();
  const {
    requestEnd,
    isChecking,
    isConfirmOpen,
    hasEnded,
    meetingInfo,
    isEnding,
    confirmEnd,
    cancelEnd,
  } = useEndSession();
  const isActive = hasActiveSession(room);
  const sessionButtonRef = useRef<HTMLButtonElement>(null);
  const endButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Flex
      data-testid="room-session-actions"
      gap="12"
      className={styles.actions}
    >
      <ButtonBeta
        ref={sessionButtonRef}
        data-testid="room-session-actions-start"
        leftIcon={<IconRecordVideo />}
        isLoading={isStarting}
        disabled={isStarting}
        onClick={() => startSession(room)}
      >
        {isActive
          ? t('webconference.session.join')
          : t('webconference.session.start')}
      </ButtonBeta>
      {isActive && room.allow_streaming && (
        <ButtonBeta
          data-testid="room-session-actions-streaming"
          variant="outline"
          leftIcon={streaming.isStreaming ? <IconRecordStop /> : <IconPlay />}
          isLoading={streaming.isToggling}
          disabled={streaming.isToggling}
          onClick={streaming.toggleStreaming}
        >
          {streaming.isStreaming
            ? t('webconference.room.streaming.stop')
            : t('webconference.room.streaming.start')}
        </ButtonBeta>
      )}
      {isActive && (
        <ButtonBeta
          ref={endButtonRef}
          data-testid="room-session-actions-end"
          color="destructive"
          leftIcon={<IconRecordStop />}
          isLoading={isChecking}
          disabled={isChecking}
          onClick={() => requestEnd(room)}
        >
          {t('webconference.session.end')}
        </ButtonBeta>
      )}
      <EndSessionModal
        isOpen={isConfirmOpen}
        meetingInfo={meetingInfo}
        isEnding={isEnding}
        // The end button goes away with the ended session: the start button takes the focus back.
        returnFocusRef={hasEnded ? sessionButtonRef : endButtonRef}
        onConfirm={confirmEnd}
        onCancel={cancelEnd}
      />
    </Flex>
  );
};
