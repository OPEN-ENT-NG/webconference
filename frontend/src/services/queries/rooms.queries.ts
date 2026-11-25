import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Invitation, Room, RoomPayload } from '~/models/room';
import { roomsService } from '~/services/api/rooms.service';

// Each status call queries the BigBlueButton server: fetched on demand only, never in the background.
const LIVE_STATUS_OPTIONS = {
  staleTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const JOIN_POLL_DELAY_MS = 10_000;

export const roomQueryOptions = {
  base: ['rooms'] as const,
  list: () =>
    queryOptions({
      queryKey: [...roomQueryOptions.base, 'list'] as const,
      queryFn: roomsService.getRooms,
      // Sessions are started in another window, where they may fail: the list catches up
      // when the user comes back to it, even before it goes stale.
      refetchOnWindowFocus: 'always',
    }),
  rights: () =>
    queryOptions({
      queryKey: [...roomQueryOptions.base, 'rights'] as const,
      queryFn: roomsService.getRights,
    }),
  allowsPublic: () =>
    queryOptions({
      queryKey: ['allowsPublic'] as const,
      queryFn: roomsService.getAllowsPublic,
      staleTime: Infinity,
    }),
  shareConfig: () =>
    queryOptions({
      queryKey: ['shareConfig'] as const,
      queryFn: roomsService.getShareConfig,
      staleTime: Infinity,
    }),
  bookmarks: () =>
    queryOptions({
      queryKey: ['bookmarks'] as const,
      queryFn: roomsService.getBookmarks,
    }),
  meetingInfo: (roomId: string) =>
    queryOptions({
      queryKey: [...roomQueryOptions.base, roomId, 'meetingInfo'] as const,
      queryFn: () => roomsService.getMeetingInfo(roomId),
      ...LIVE_STATUS_OPTIONS,
    }),
  running: (roomId: string) =>
    queryOptions({
      queryKey: [...roomQueryOptions.base, roomId, 'running'] as const,
      queryFn: () => roomsService.isRunning(roomId),
      ...LIVE_STATUS_OPTIONS,
    }),
  // Polled by the waiting page, like the guest page does, until the session opens.
  joinable: (roomId: string) =>
    queryOptions({
      queryKey: [...roomQueryOptions.base, roomId, 'joinable'] as const,
      queryFn: () => roomsService.isJoinable(roomId),
      ...LIVE_STATUS_OPTIONS,
      // After a failure the page asks the user to retry instead of polling a failing server.
      refetchInterval: (query) =>
        query.state.status === 'error' ? false : JOIN_POLL_DELAY_MS,
      refetchIntervalInBackground: true,
    }),
  structureOpenedRooms: (roomId: string) =>
    queryOptions({
      queryKey: [
        ...roomQueryOptions.base,
        roomId,
        'structureOpenedRooms',
      ] as const,
      queryFn: () => roomsService.getStructureOpenedRooms(roomId),
      ...LIVE_STATUS_OPTIONS,
    }),
};

export const useGetRooms = () => useQuery(roomQueryOptions.list());

export const useGetRoomRights = () => useQuery(roomQueryOptions.rights());

export const useGetAllowsPublic = () =>
  useQuery(roomQueryOptions.allowsPublic());

export const useGetShareConfig = () => useQuery(roomQueryOptions.shareConfig());

export const useGetBookmarks = () => useQuery(roomQueryOptions.bookmarks());

export const useGetMeetingInfo = (roomId: string) =>
  useQuery(roomQueryOptions.meetingInfo(roomId));

export const useGetMeetingRunning = (roomId: string) =>
  useQuery(roomQueryOptions.running(roomId));

export const useGetJoinable = (roomId: string) =>
  useQuery(roomQueryOptions.joinable(roomId));

export const useGetStructureOpenedRooms = (roomId: string) =>
  useQuery(roomQueryOptions.structureOpenedRooms(roomId));

// Only the list changes: the rights and the per-room statuses would re-query the server for nothing.
const useInvalidateRooms = () => {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      queryKey: roomQueryOptions.list().queryKey,
    });
};

export const useCreateRoom = () => {
  const invalidateRooms = useInvalidateRooms();
  return useMutation({
    mutationFn: roomsService.createRoom,
    onSuccess: invalidateRooms,
  });
};

export const useUpdateRoom = () => {
  const invalidateRooms = useInvalidateRooms();
  return useMutation({
    mutationFn: ({ roomId, room }: { roomId: string; room: RoomPayload }) =>
      roomsService.updateRoom(roomId, room),
    onSuccess: invalidateRooms,
  });
};

export const useDeleteRoom = () => {
  const invalidateRooms = useInvalidateRooms();
  return useMutation({
    mutationFn: roomsService.deleteRoom,
    onSuccess: invalidateRooms,
  });
};

export const useEndRoom = () => {
  const invalidateRooms = useInvalidateRooms();
  return useMutation({
    mutationFn: roomsService.endRoom,
    onSuccess: invalidateRooms,
  });
};

// Local updates spare a list refetch, which re-queries BigBlueButton for every active session.
export const useUpdateCachedRoom = () => {
  const queryClient = useQueryClient();
  return (roomId: string, changes: Partial<Room>) =>
    queryClient.setQueryData<Room[]>(
      roomQueryOptions.list().queryKey,
      (rooms) =>
        rooms?.map((room) =>
          room.id === roomId ? { ...room, ...changes } : room,
        ),
    );
};

export const useRegenerateGuestLink = () => {
  const updateCachedRoom = useUpdateCachedRoom();
  return useMutation({
    mutationFn: roomsService.regenerateGuestLink,
    onSuccess: ({ guest_link, guest_link_state }, roomId) =>
      updateCachedRoom(roomId, { guest_link, guest_link_state }),
  });
};

// Streaming and invitations leave the stored rooms unchanged: refetching the list
// would only re-query BigBlueButton for every active session.
export const useStartStream = () =>
  useMutation({ mutationFn: roomsService.startStream });

export const useStopStream = () =>
  useMutation({ mutationFn: roomsService.stopStream });

export const useSendInvitation = () =>
  useMutation({
    mutationFn: ({
      roomId,
      invitation,
    }: {
      roomId: string;
      invitation: Invitation;
    }) => roomsService.sendInvitation(roomId, invitation),
  });
