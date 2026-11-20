import { useQuery } from '@tanstack/react-query';
import { roomQueryOptions } from '~/services/queries/rooms.queries';
import { sortRoomsByName } from '~/utils/room';

export const useSortedRooms = () =>
  useQuery({ ...roomQueryOptions.list(), select: sortRoomsByName });
