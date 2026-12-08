import { Alert, ButtonBeta, Heading } from '@edifice.io/react';
import { IconClock, IconRefresh } from '@edifice.io/react/icons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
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
    <div
      data-testid="waiting-page"
      className="d-flex flex-column flex-grow-1 justify-content-md-center align-items-center gap-24 text-center py-16 py-md-32"
    >
      <JoinStatusIcon icon={IconClock} />
      <Heading data-testid="waiting-page-title" level="h2" headingStyle="h3">
        {t('webconference.waiting.message')}
      </Heading>
      <p
        data-testid="waiting-page-status"
        role="status"
        className="col-12 col-lg-6 mb-0"
      >
        {t('webconference.waiting.auto')}
      </p>
      {isError && (
        <Alert type="danger" className="col-12 col-lg-6 text-start">
          {t('webconference.waiting.error')}
        </Alert>
      )}
      <ButtonBeta
        data-testid="waiting-page-refresh"
        leftIcon={<IconRefresh />}
        onClick={() => roomsService.retryJoin(roomId)}
      >
        {t('webconference.waiting.refresh')}
      </ButtonBeta>
    </div>
  );
};
