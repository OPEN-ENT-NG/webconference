import { Button, EmptyScreen } from '@edifice.io/react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import illuVideoRecorder from '~/assets/illu-videorecorder.svg';
import { roomsService } from '~/services/api/rooms.service';
import { useGetJoinable } from '~/services/queries/rooms.queries';

export const WaitingPage = () => {
  const { t } = useTranslation('webconference');
  const roomId = useParams<'id'>().id!;
  const { data: joinable } = useGetJoinable(roomId);

  useEffect(() => {
    if (joinable) roomsService.retryJoin(roomId);
  }, [joinable, roomId]);

  return (
    <div className="d-flex flex-column gap-16 align-items-center text-center mx-auto my-48 px-16">
      <EmptyScreen
        imageSrc={illuVideoRecorder}
        size={200}
        title={t('webconference.waiting.message')}
        text={t('webconference.waiting.auto')}
      />
      <Button onClick={() => roomsService.retryJoin(roomId)}>
        {t('webconference.waiting.refresh')}
      </Button>
    </div>
  );
};
