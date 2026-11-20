import { useEdificeClient, useToast } from '@edifice.io/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useRefetchRoomsLater } from '~/hooks/useRefetchRoomsLater';
import { Room } from '~/models/room';
import { roomsService } from '~/services/api/rooms.service';
import {
  roomQueryOptions,
  useUpdateCachedRoom,
} from '~/services/queries/rooms.queries';
import { hasActiveSession } from '~/utils/room';

export const useStartSession = ({
  onJoined,
}: {
  onJoined: (room: Room) => void;
}) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useEdificeClient();
  const updateCachedRoom = useUpdateCachedRoom();
  const refetchRoomsLater = useRefetchRoomsLater();

  const { mutate, isPending } = useMutation({
    mutationFn: async (room: Room) => {
      const isRunning = await queryClient.fetchQuery(
        roomQueryOptions.running(room.id),
      );
      // Someone else opened the room since the list was loaded.
      if (isRunning && !hasActiveSession(room)) {
        toast.info(t('webconference.room.join.opened'));
        refetchRoomsLater();
        return;
      }

      roomsService.joinRoom(room.id);
      // Without a running meeting, the join route opens a new session led by this user.
      if (!isRunning) {
        updateCachedRoom(room.id, {
          active_session: room.active_session ?? '',
          opener: user?.username ?? null,
          sessions: room.sessions + 1,
        });
      }
      onJoined(room);
    },
    onError: () => toast.error(t('webconference.session.start.error')),
  });

  return { startSession: mutate, isStarting: isPending };
};
