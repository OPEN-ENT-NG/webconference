import { useToast } from '@edifice.io/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRefetchRoomsLater } from '~/hooks/useRefetchRoomsLater';
import { MeetingInfo, Room } from '~/models/room';
import {
  roomQueryOptions,
  useEndRoom,
  useUpdateCachedRoom,
} from '~/services/queries/rooms.queries';

type PendingEnd = {
  room: Room;
  meetingInfo: MeetingInfo;
};

export const useEndSession = () => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const queryClient = useQueryClient();
  const updateCachedRoom = useUpdateCachedRoom();
  const refetchRoomsLater = useRefetchRoomsLater();
  const endRoom = useEndRoom();
  const [pendingEnd, setPendingEnd] = useState<PendingEnd | null>(null);

  const checkMeeting = useMutation({
    mutationFn: async (room: Room) => {
      const isRunning = await queryClient.fetchQuery(
        roomQueryOptions.running(room.id),
      );
      const meetingInfo = isRunning
        ? await queryClient.fetchQuery(roomQueryOptions.meetingInfo(room.id))
        : null;
      return { room, meetingInfo };
    },
    onSuccess: ({ room, meetingInfo }) => {
      if (!meetingInfo) {
        toast.info(t('webconference.room.end.ended'));
        refetchRoomsLater();
        return;
      }
      setPendingEnd({ room, meetingInfo });
    },
    onError: () => toast.error(t('webconference.room.end.error')),
  });

  const confirmEnd = () => {
    if (!pendingEnd || endRoom.isPending) return;
    const { room } = pendingEnd;
    endRoom.mutate(room.id, {
      onSuccess: () => {
        updateCachedRoom(room.id, { active_session: null, opener: null });
        setPendingEnd(null);
      },
      onError: () => toast.error(t('webconference.room.end.error')),
    });
  };

  return {
    requestEnd: checkMeeting.mutate,
    isChecking: checkMeeting.isPending,
    meetingInfo: pendingEnd?.meetingInfo ?? null,
    confirmEnd,
    cancelEnd: () => setPendingEnd(null),
  };
};
