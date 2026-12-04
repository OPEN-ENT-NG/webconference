import { useTranslation } from 'react-i18next';
import { useUserStructures } from '~/hooks/useUserStructures';
import { Room } from '~/models/room';

export const useRoomMetadata = (room: Room) => {
  const { t } = useTranslation('webconference');
  const { hasSeveralStructures, getStructureName } = useUserStructures();

  return [
    hasSeveralStructures && getStructureName(room.structure),
    room.allow_waiting_room && t('webconference.room.waiting.room.enabled'),
    t('webconference.sessions.count', { count: room.sessions }),
  ]
    .filter(Boolean)
    .join(' · ');
};
