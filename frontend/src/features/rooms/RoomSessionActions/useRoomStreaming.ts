import { useToast } from '@edifice.io/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useStartStream,
  useStopStream,
} from '~/services/queries/rooms.queries';

// The API exposes no stream status, so it is tracked from the user's own actions.
export const useRoomStreaming = () => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const startStream = useStartStream();
  const stopStream = useStopStream();
  const [streamingByRoom, setStreamingByRoom] = useState<
    Record<string, boolean>
  >({});

  const isStreaming = (roomId: string) => !!streamingByRoom[roomId];

  const setStreaming = (roomId: string, streaming: boolean) =>
    setStreamingByRoom((previous) => ({ ...previous, [roomId]: streaming }));

  const toggleStreaming = (roomId: string) => {
    const streaming = isStreaming(roomId);
    const mutation = streaming ? stopStream : startStream;
    mutation.mutate(roomId, {
      onSuccess: () => setStreaming(roomId, !streaming),
      onError: () => toast.error(t('webconference.room.streaming.error')),
    });
  };

  return {
    isStreaming,
    setStreaming,
    toggleStreaming,
    isToggling: startStream.isPending || stopStream.isPending,
  };
};
