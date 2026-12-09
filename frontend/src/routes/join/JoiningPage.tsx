import { ButtonBeta } from '@edifice.io/react';
import { IconRefresh } from '@edifice.io/react/icons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { StatusScreen } from '~/components/StatusScreen/StatusScreen';
import { JoinStatusSkeleton } from '~/features/join/JoinStatusSkeleton/JoinStatusSkeleton';
import { useJoinRoom } from '~/services/queries/rooms.queries';

export const JoiningPage = () => {
  const { t } = useTranslation('webconference');
  const roomId = useParams<'id'>().id!;
  const { mutate: join, isError } = useJoinRoom();

  useEffect(() => {
    join(roomId);
  }, [join, roomId]);

  if (!isError) return <JoinStatusSkeleton />;

  return (
    <StatusScreen data-testid="joining-page">
      <StatusScreen.Alert type="danger">
        {t('webconference.joining.error')}
      </StatusScreen.Alert>
      <ButtonBeta
        data-testid="joining-page-retry"
        leftIcon={<IconRefresh />}
        onClick={() => join(roomId)}
      >
        {t('webconference.joining.retry')}
      </ButtonBeta>
    </StatusScreen>
  );
};
