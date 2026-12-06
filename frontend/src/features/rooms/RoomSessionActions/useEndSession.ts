import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useActionToast } from '~/hooks/useActionToast';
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
  const toast = useActionToast('session-end');
  const queryClient = useQueryClient();
  const updateCachedRoom = useUpdateCachedRoom();
  const refetchRoomsLater = useRefetchRoomsLater();
  const endRoom = useEndRoom();
  // Kept once the confirmation closes, so the modal keeps its message while it fades out.
  const [pendingEnd, setPendingEnd] = useState<PendingEnd | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);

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
      setHasEnded(false);
      setIsConfirmOpen(true);
    },
    onError: () => toast.error(t('webconference.room.end.error')),
  });

  // Only the open confirmation calls it, and it opens with the pending end set.
  const confirmEnd = () => {
    const { room } = pendingEnd!;
    endRoom.mutate(room.id, {
      onSuccess: () => {
        updateCachedRoom(room.id, { active_session: null, opener: null });
        setHasEnded(true);
        setIsConfirmOpen(false);
        toast.success(t('webconference.session.end.success'));
      },
      onError: () => toast.error(t('webconference.room.end.error')),
    });
  };

  return {
    requestEnd: checkMeeting.mutate,
    isChecking: checkMeeting.isPending,
    isConfirmOpen,
    hasEnded,
    meetingInfo: pendingEnd?.meetingInfo ?? null,
    isEnding: endRoom.isPending,
    confirmEnd,
    cancelEnd: () => {
      toast.clearError();
      setIsConfirmOpen(false);
    },
  };
};
