import { useEdificeClient } from '@edifice.io/react';
import { rights } from '~/config/workflows';
import { Room } from '~/models/room';
import { useGetRoomRights } from '~/services/queries/rooms.queries';

export const useRoomRights = (room: Room) => {
  const { user } = useEdificeClient();
  const { data: roomRights = [] } = useGetRoomRights();

  const isOwner = !!user && room.owner_id === user.userId;
  const actions = roomRights
    .filter(({ resource_id }) => resource_id === room.id)
    .map(({ action }) => action);

  return {
    canManage: isOwner || actions.includes(rights.manager.right),
    canContrib: isOwner || actions.includes(rights.contrib.right),
  };
};
