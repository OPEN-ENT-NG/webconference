import { ConfirmModal } from '@edifice.io/react';
import { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { MeetingInfo } from '~/models/room';
import { fillIndexedPlaceholders } from '~/utils/placeholders';

type EndSessionModalProps = {
  meetingInfo: MeetingInfo | null;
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
  meetingInfo,
  onConfirm,
  onCancel,
}: EndSessionModalProps) => {
  const { t } = useTranslation('webconference');

  return (
    <ConfirmModal
      id="end-session-modal"
      isOpen={!!meetingInfo}
      header={t('webconference.session.end')}
      body={meetingInfo && getEndSessionMessage(t, meetingInfo)}
      okText={t('webconference.session.end')}
      koText={t('webconference.cancel')}
      onSuccess={onConfirm}
      onCancel={onCancel}
    />
  );
};
