import { getHeaders } from "../node_modules/edifice-k6-commons/dist/index.js";
import { check, fail } from "k6";
import http, { RefinedResponse } from "k6/http";

const rootUrl = __ENV.ROOT_URL;
export const webconfUrl = `${rootUrl}/webconference`;

export type RoomPayload = {
  name?: string;
  structure?: string;
  allow_waiting_room?: boolean;
  allow_streaming?: boolean;
  streaming_link?: string | null;
  streaming_key?: string | null;
};

export type Room = {
  id: string;
  name: string;
  owner?: string;
  owner_id?: string;
  sessions?: number;
  link?: string;
  allow_waiting_room?: boolean | null;
  allow_streaming?: boolean | null;
  streaming_link?: string | null;
  streaming_key?: string | null;
  active_session?: string | null;
  structure?: string;
  collab?: boolean;
  opener?: string | null;
  guest_link_enabled?: boolean;
  guest_link?: string;
  guest_link_state?: "next" | "current";
  streaming_active?: boolean;
};

export type RoomRight = {
  resource_id: string;
  action: string;
};

export type Invitation = {
  link?: string;
  subject?: string;
  body?: string;
  invitees?: string[];
};

export const GUEST_LINK_PATTERN = /\/webconference\/pub\/[A-Za-z0-9_-]{43}$/;

/** Error keys of the room settings the API refuses (RoomSettingsValidator). */
export const STRUCTURE_NOT_ALLOWED = "webconference.room.structure.not.allowed";
export const STREAMING_LINK_NOT_ALLOWED =
  "webconference.room.streaming.allowed.error";
export const STREAMING_KEY_INVALID = "webconference.room.streaming.key.invalid";

/** A stream link the API accepts: RTMP(S) with "peertube" in the host. */
export const PEERTUBE_STREAM_LINK = "rtmp://peertube.example.org/live";

export function uniqueName(prefix: string): string {
  return `${prefix} ${Math.random().toString(36).substring(2, 9)}`;
}

export function parseJson<T>(res: RefinedResponse<any>): T | null {
  try {
    return JSON.parse(res.body as string) as T;
  } catch (e) {
    return null;
  }
}

/** True when the API refused the request as invalid, with the given error key. */
export function isRefusedWith(
  res: RefinedResponse<any>,
  error: string,
): boolean {
  return (
    res.status === 400 && parseJson<{ error?: string }>(res)?.error === error
  );
}

export function createRoom(
  room: RoomPayload,
  isPublic = false,
): RefinedResponse<any> {
  return http.post(`${webconfUrl}/rooms/${isPublic}`, JSON.stringify(room), {
    headers: getHeaders(),
  });
}

export function createRoomOrFail(room: RoomPayload, isPublic = false): Room {
  const res = createRoom(room, isPublic);
  const ok = check(res, {
    "Creating a room should be ok": (r) => r.status === 200,
  });
  const created = ok ? parseJson<Room>(res) : null;
  if (!created) {
    fail(`Could not create the room: ${res.status} ${res.body}`);
  }
  return created;
}

export function getRoom(roomId: string): RefinedResponse<any> {
  return http.get(`${webconfUrl}/rooms/${roomId}`, { headers: getHeaders() });
}

export function listRooms(): RefinedResponse<any> {
  return http.get(`${webconfUrl}/rooms`, { headers: getHeaders() });
}

export function listRoomsOrFail(): Room[] {
  const res = listRooms();
  check(res, {
    "Listing the rooms should be ok": (r) => r.status === 200,
  });
  return parseJson<Room[]>(res) || [];
}

export function findRoom(rooms: Room[], roomId: string): Room | undefined {
  return rooms.filter((room) => room.id === roomId)[0];
}

export function updateRoom(
  roomId: string,
  room: RoomPayload,
  isPublic = false,
): RefinedResponse<any> {
  return http.put(
    `${webconfUrl}/rooms/${roomId}/${isPublic}`,
    JSON.stringify(room),
    { headers: getHeaders() },
  );
}

export function deleteRoom(roomId: string): RefinedResponse<any> {
  return http.del(`${webconfUrl}/rooms/${roomId}`, null, {
    headers: getHeaders(),
  });
}

export function regenerateGuestLink(roomId: string): RefinedResponse<any> {
  return http.post(`${webconfUrl}/rooms/${roomId}/guest-link`, "{}", {
    headers: getHeaders(),
  });
}

export function getAllMyRoomRights(): RefinedResponse<any> {
  return http.get(`${webconfUrl}/rooms/rights/all`, { headers: getHeaders() });
}

export function getRoomRightsOrFail(): RoomRight[] {
  const res = getAllMyRoomRights();
  check(res, {
    "Getting my room rights should be ok": (r) => r.status === 200,
  });
  return parseJson<RoomRight[]>(res) || [];
}

// Joining may open a session: a POST, answered with the address to open (BBB, waiting or error page).
export function joinRoom(roomId: string): RefinedResponse<any> {
  return http.post(`${webconfUrl}/rooms/${roomId}/join`, "{}", {
    headers: getHeaders(),
  });
}

// What an image or a link pointing at a room action sends: the platform checks no XSRF token on a GET.
export function getRoomAction(
  roomId: string,
  action: string,
): RefinedResponse<any> {
  return http.get(`${webconfUrl}/rooms/${roomId}/${action}`, {
    headers: getHeaders(),
    redirects: 0,
  });
}

// The link shared to join a room only redirects to the join page: the redirect must not be followed.
export function openRoomLink(roomId: string): RefinedResponse<any> {
  return http.get(`${webconfUrl}/rooms/${roomId}/join`, {
    headers: getHeaders(),
    redirects: 0,
  });
}

export function getJoinStatus(roomId: string): RefinedResponse<any> {
  return http.get(`${webconfUrl}/rooms/${roomId}/join/status`, {
    headers: getHeaders(),
  });
}

export function getStructureOpenedRooms(roomId: string): RefinedResponse<any> {
  return http.get(`${webconfUrl}/rooms/${roomId}/structure/opened-rooms`, {
    headers: getHeaders(),
  });
}

export function endSession(roomId: string): RefinedResponse<any> {
  return http.post(`${webconfUrl}/rooms/${roomId}/end`, "{}", {
    headers: getHeaders(),
  });
}

export function getRunning(roomId: string): RefinedResponse<any> {
  return http.get(`${webconfUrl}/rooms/${roomId}/running`, {
    headers: getHeaders(),
  });
}

export function getMeetingInfo(roomId: string): RefinedResponse<any> {
  return http.get(`${webconfUrl}/rooms/${roomId}/meetingInfo`, {
    headers: getHeaders(),
  });
}

export function startStream(roomId: string): RefinedResponse<any> {
  return http.post(`${webconfUrl}/rooms/${roomId}/stream/start`, "{}", {
    headers: getHeaders(),
  });
}

export function stopStream(roomId: string): RefinedResponse<any> {
  return http.post(`${webconfUrl}/rooms/${roomId}/stream/stop`, "{}", {
    headers: getHeaders(),
  });
}

export function createStreaming(roomId: string): RefinedResponse<any> {
  return http.post(`${webconfUrl}/stream/create/${roomId}`, "{}", {
    headers: getHeaders(),
  });
}

export function sendInvitation(
  roomId: string,
  invitation: Invitation | string,
): RefinedResponse<any> {
  const body =
    typeof invitation === "string" ? invitation : JSON.stringify(invitation);
  return http.post(`${webconfUrl}/rooms/${roomId}/invitation`, body, {
    headers: getHeaders(),
  });
}

/** Room ids are UUIDs: this one belongs to no room. */
export function unknownRoomId(): string {
  const hex = () => Math.floor(Math.random() * 16).toString(16);
  const part = (n: number) => Array.from({ length: n }, hex).join("");
  return `${part(8)}-${part(4)}-4${part(3)}-a${part(3)}-${part(12)}`;
}
