import { Button } from '@edifice.io/react';
import { IconPlus } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';
import { useRoomModals } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { useSortedRooms } from '~/hooks/useSortedRooms';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';

// Without any room, the empty screen carries the creation button instead.
export const CreateRoomButton = () => {
  const { t } = useTranslation('webconference');
  const { canCreate } = useWorkflowRights();
  const { data: rooms } = useSortedRooms();
  const { openModal } = useRoomModals();

  if (!canCreate || !rooms?.length) return null;

  return (
    <Button leftIcon={<IconPlus />} onClick={() => openModal('create')}>
      {t('webconference.room.create')}
    </Button>
  );
};
