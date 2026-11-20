import { useQueryClient } from '@tanstack/react-query';
import { roomQueryOptions } from '~/services/queries/rooms.queries';

const REFETCH_DELAY_MS = 1000;

export const useRefetchRoomsLater = () => {
  const queryClient = useQueryClient();
  return () =>
    window.setTimeout(
      () =>
        queryClient.invalidateQueries({
          queryKey: roomQueryOptions.list().queryKey,
        }),
      REFETCH_DELAY_MS,
    );
};
