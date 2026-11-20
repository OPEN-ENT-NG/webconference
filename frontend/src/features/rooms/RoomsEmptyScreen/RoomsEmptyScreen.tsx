import { Button, EmptyScreen, Heading } from '@edifice.io/react';
import { IconPlus } from '@edifice.io/react/icons';
import { Trans, useTranslation } from 'react-i18next';
import illuVideoRecorder from '~/assets/illu-videorecorder.svg';
import { useRoomModals } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';

export const RoomsEmptyScreen = () => {
  const { t } = useTranslation('webconference');
  const { canCreate } = useWorkflowRights();
  const { openModal } = useRoomModals();

  return (
    <div className="d-flex flex-column gap-16 align-items-center text-center mx-auto my-48 px-16">
      <EmptyScreen imageSrc={illuVideoRecorder} size={200} />
      {canCreate ? (
        <>
          <Heading level="h2" headingStyle="h3" className="text-secondary">
            {t('webconference.rooms.title.empty')}
          </Heading>
          <p>
            {/* The text holds a <br> tag. */}
            <Trans i18nKey="webconference.rooms.empty" ns="webconference" />
          </p>
          <Button leftIcon={<IconPlus />} onClick={() => openModal('create')}>
            {t('webconference.room.create')}
          </Button>
        </>
      ) : (
        <p>{t('webconference.rooms.empty.no.rights')}</p>
      )}
    </div>
  );
};
