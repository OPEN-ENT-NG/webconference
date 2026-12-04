import { useToast } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { ERROR_TOAST_OPTIONS } from '~/config/toast';
import { Room } from '~/models/room';
import {
  useStartStream,
  useStopStream,
  useUpdateCachedRoom,
} from '~/services/queries/rooms.queries';
import { hasActiveSession } from '~/utils/room';

export const useRoomStreaming = (room: Room) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const startStream = useStartStream();
  const stopStream = useStopStream();
  const updateCachedRoom = useUpdateCachedRoom();

  const isStreaming = hasActiveSession(room) && !!room.streaming_active;

  const toggleStreaming = () => {
    const mutation = isStreaming ? stopStream : startStream;
    mutation.mutate(room.id, {
      onSuccess: () =>
        updateCachedRoom(room.id, { streaming_active: !isStreaming }),
      onError: () =>
        toast.error(
          t('webconference.room.streaming.error'),
          ERROR_TOAST_OPTIONS,
        ),
    });
  };

  return {
    isStreaming,
    toggleStreaming,
    isToggling: startStream.isPending || stopStream.isPending,
  };
};
