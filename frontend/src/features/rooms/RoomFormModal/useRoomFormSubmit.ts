import { useToast } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { useRoomSelection } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { Room } from '~/models/room';
import { useCreateRoom, useUpdateRoom } from '~/services/queries/rooms.queries';
import { RoomFormValues, toRoomPayload } from './room-form';

export const useRoomFormSubmit = (
  room: Room | undefined,
  onDone: () => void,
) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const { selectRoom } = useRoomSelection();
  const createRoom = useCreateRoom();
  const updateRoom = useUpdateRoom();

  const submitRoom = (values: RoomFormValues) => {
    const payload = toRoomPayload(values);
    if (!room) {
      createRoom.mutate(payload, {
        onSuccess: ({ id }) => {
          selectRoom(id);
          onDone();
        },
        onError: () => toast.error(t('webconference.room.create.error')),
      });
      return;
    }

    updateRoom.mutate(
      { roomId: room.id, room: payload },
      {
        onSuccess: onDone,
        onError: () => toast.error(t('webconference.room.update.error')),
      },
    );
  };

  return {
    submitRoom,
    isSubmitting: createRoom.isPending || updateRoom.isPending,
  };
};
