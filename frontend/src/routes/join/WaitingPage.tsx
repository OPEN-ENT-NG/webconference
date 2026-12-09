import { ButtonBeta, Heading } from '@edifice.io/react';
import { IconClock, IconRefresh } from '@edifice.io/react/icons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { StatusScreen } from '~/components/StatusScreen/StatusScreen';
import { JoinStatusIcon } from '~/features/join/JoinStatusIcon/JoinStatusIcon';
import { roomsService } from '~/services/api/rooms.service';
import { useGetJoinable } from '~/services/queries/rooms.queries';

export const WaitingPage = () => {
  const { t } = useTranslation('webconference');
  const roomId = useParams<'id'>().id!;
  const { data: joinable, isError } = useGetJoinable(roomId);

  useEffect(() => {
    if (joinable) roomsService.retryJoin(roomId);
  }, [joinable, roomId]);

  return (
    <StatusScreen data-testid="waiting-page">
      <JoinStatusIcon icon={IconClock} />
      <Heading data-testid="waiting-page-title" level="h2" headingStyle="h3">
        {t('webconference.waiting.message')}
      </Heading>
      <StatusScreen.Text data-testid="waiting-page-status" role="status">
        {t('webconference.waiting.auto')}
      </StatusScreen.Text>
      {isError && (
        <StatusScreen.Alert type="danger">
          {t('webconference.waiting.error')}
        </StatusScreen.Alert>
      )}
      <ButtonBeta
        data-testid="waiting-page-refresh"
        leftIcon={<IconRefresh />}
        onClick={() => roomsService.retryJoin(roomId)}
      >
        {t('webconference.waiting.refresh')}
      </ButtonBeta>
    </StatusScreen>
  );
};
