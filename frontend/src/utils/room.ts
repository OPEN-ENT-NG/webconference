import { Room } from '~/models/room';
import { baseURL } from '~/services/api/rooms.service';

export const hasActiveSession = (room: Room) => room.active_session != null;

export const sortRoomsByName = (rooms: Room[]) =>
  [...rooms].sort((a, b) => a.name.localeCompare(b.name));

// The stored `link` is built from the Referer at creation time, so it may point to another host.
export const getRoomJoinUrl = (roomId: string) =>
  `${window.location.origin}${baseURL}/rooms/${roomId}/join`;
