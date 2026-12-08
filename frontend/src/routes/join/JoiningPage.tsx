import { Alert, ButtonBeta, LoadingScreen } from '@edifice.io/react';
import { IconRefresh } from '@edifice.io/react/icons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useJoinRoom } from '~/services/queries/rooms.queries';

export const JoiningPage = () => {
  const { t } = useTranslation('webconference');
  const roomId = useParams<'id'>().id!;
  const { mutate: join, isError } = useJoinRoom();

  useEffect(() => {
    join(roomId);
  }, [join, roomId]);

  if (!isError) return <LoadingScreen position={false} />;

  return (
    <div
      data-testid="joining-page"
      className="d-flex flex-column flex-grow-1 justify-content-md-center align-items-center gap-24 text-center py-16 py-md-32"
    >
      <Alert type="danger" className="col-12 col-lg-6 text-start">
        {t('webconference.joining.error')}
      </Alert>
      <ButtonBeta
        data-testid="joining-page-retry"
        leftIcon={<IconRefresh />}
        onClick={() => join(roomId)}
      >
        {t('webconference.joining.retry')}
      </ButtonBeta>
    </div>
  );
};
