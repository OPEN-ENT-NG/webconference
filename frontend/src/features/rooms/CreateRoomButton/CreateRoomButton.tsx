import { ButtonBeta, ButtonBetaVariant } from '@edifice.io/react';
import { IconPlus } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';
import { useRoomModals } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';

type CreateRoomButtonProps = {
  variant?: ButtonBetaVariant;
};

export const CreateRoomButton = ({
  variant = 'filled',
}: CreateRoomButtonProps) => {
  const { t } = useTranslation('webconference');
  const { canCreate } = useWorkflowRights();
  const { openModal } = useRoomModals();

  if (!canCreate) return null;

  return (
    <ButtonBeta
      data-testid="create-room-button"
      variant={variant}
      leftIcon={<IconPlus />}
      onClick={(event) => openModal('create', event.currentTarget)}
    >
      {t('webconference.room.create')}
    </ButtonBeta>
  );
};
