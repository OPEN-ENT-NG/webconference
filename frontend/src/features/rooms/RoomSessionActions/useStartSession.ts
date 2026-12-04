import { useEdificeClient, useToast } from '@edifice.io/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ERROR_TOAST_OPTIONS } from '~/config/toast';
import { useRefetchRoomsLater } from '~/hooks/useRefetchRoomsLater';
import { Room } from '~/models/room';
import { roomsService } from '~/services/api/rooms.service';
import {
  roomQueryOptions,
  useUpdateCachedRoom,
} from '~/services/queries/rooms.queries';
import { hasActiveSession } from '~/utils/room';

type StartSessionVariables = {
  room: Room;
  joinWindow: Window;
};

export const useStartSession = () => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useEdificeClient();
  const updateCachedRoom = useUpdateCachedRoom();
  const refetchRoomsLater = useRefetchRoomsLater();

  const { mutate, isPending } = useMutation({
    mutationFn: async ({ room, joinWindow }: StartSessionVariables) => {
      const isRunning = await queryClient.fetchQuery(
        roomQueryOptions.running(room.id),
      );
      // Someone else opened the room since the list was loaded.
      if (isRunning && !hasActiveSession(room)) {
        joinWindow.close();
        toast.info(t('webconference.room.join.opened'));
        refetchRoomsLater();
        return;
      }

      joinWindow.location.href = roomsService.getJoinUrl(room.id);
      // Without a running meeting, the join route opens a new session led by this user.
      if (!isRunning) {
        updateCachedRoom(room.id, {
          active_session: room.active_session ?? '',
          opener: user?.username ?? null,
          sessions: room.sessions + 1,
          streaming_active: room.allow_streaming,
        });
      }
    },
    onError: (_error, { joinWindow }) => {
      joinWindow.close();
      toast.error(t('webconference.session.start.error'), ERROR_TOAST_OPTIONS);
    },
  });

  const startSession = (room: Room) => {
    const joinWindow = roomsService.openJoinWindow();
    if (!joinWindow) {
      toast.error(
        t('webconference.session.window.blocked'),
        ERROR_TOAST_OPTIONS,
      );
      return;
    }
    mutate({ room, joinWindow });
  };

  return { startSession, isStarting: isPending };
};
