import { IconRecordStop } from '@edifice.io/react/icons';
import { TFunction } from 'i18next';
import { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmationModal } from '~/features/rooms/ConfirmationModal/ConfirmationModal';
import { MeetingInfo } from '~/models/room';
import { fillIndexedPlaceholders } from '~/utils/placeholders';

type EndSessionModalProps = {
  isOpen: boolean;
  meetingInfo: MeetingInfo | null;
  isEnding: boolean;
  returnFocusRef: RefObject<HTMLElement>;
  onConfirm: () => void;
  onCancel: () => void;
};

export const getEndSessionMessage = (
  t: TFunction,
  { participantCount, moderatorCount }: MeetingInfo,
) => {
  const participants = Number(participantCount);
  const moderators = Number(moderatorCount);

  if (participants <= 1) {
    return fillIndexedPlaceholders(
      t('webconference.room.end.confirmation.alone'),
      [moderators],
    );
  }
  if (moderators <= 1) {
    return fillIndexedPlaceholders(
      t('webconference.room.end.confirmation.multiple.one.modo'),
      [participants],
    );
  }
  return fillIndexedPlaceholders(
    t('webconference.room.end.confirmation.multiple.modos'),
    [participants, moderators],
  );
};

export const EndSessionModal = ({
  isOpen,
  meetingInfo,
  isEnding,
  returnFocusRef,
  onConfirm,
  onCancel,
}: EndSessionModalProps) => {
  const { t } = useTranslation('webconference');

  return (
    <ConfirmationModal
      id="end-session-modal"
      data-testid="end-session-modal"
      isOpen={isOpen}
      title={t('webconference.session.end.title')}
      confirmLabel={t('webconference.session.end')}
      confirmIcon={<IconRecordStop />}
      isDestructive
      isConfirming={isEnding}
      returnFocusRef={returnFocusRef}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      {meetingInfo && getEndSessionMessage(t, meetingInfo)}
    </ConfirmationModal>
  );
};
