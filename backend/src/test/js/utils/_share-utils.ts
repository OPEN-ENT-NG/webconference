import { getHeaders } from "../node_modules/edifice-k6-commons/dist/index.js";
import { check } from "k6";
import http, { RefinedResponse } from "k6/http";
import { webconfUrl } from "./_room-utils.ts";

export const CONTRIB_RIGHT = "webconference.contrib";
export const MANAGER_RIGHT = "webconference.manager";

export type Shares = {
  users: Record<string, string[]>;
  groups: Record<string, string[]>;
  bookmarks: Record<string, string[]>;
};

export type ShareAction = {
  name: string[];
  displayName: string;
  type: string;
};

export type ShareResponse = {
  actions: ShareAction[];
  groups: {
    visibles: Array<{ id: string; name: string }>;
    checked: Record<string, string[]>;
  };
  users: {
    visibles: Array<{ id: string; username?: string }>;
    checked: Record<string, string[]>;
  };
};

/** Share actions of a room, by right: a manager also gets the contributor actions. */
export type RoomShareRights = {
  contrib: string[];
  manager: string[];
};

export function getRoomShares(roomId: string): RefinedResponse<any> {
  return http.get(`${webconfUrl}/share/json/${roomId}?search=`, {
    headers: getHeaders(),
  });
}

export function getRoomSharesOrFail(roomId: string): ShareResponse {
  const res = getRoomShares(roomId);
  check(res, {
    "Getting the shares of a room should be ok": (r) => r.status === 200,
  });
  return JSON.parse(res.body as string);
}

export function getRoomShareRightsOrFail(roomId: string): RoomShareRights {
  const shares = getRoomSharesOrFail(roomId);
  const actionsOf = (displayName: string) =>
    shares.actions
      .filter((action) => action.displayName === displayName)
      .reduce((names: string[], action) => names.concat(action.name), []);
  const contrib = actionsOf(CONTRIB_RIGHT);
  return { contrib, manager: contrib.concat(actionsOf(MANAGER_RIGHT)) };
}

export function shareRoom(
  roomId: string,
  shares: Shares,
): RefinedResponse<any> {
  return http.put(
    `${webconfUrl}/share/resource/${roomId}`,
    JSON.stringify(shares),
    { headers: getHeaders() },
  );
}

export function shareRoomOrFail(roomId: string, shares: Shares) {
  const res = shareRoom(roomId, shares);
  check(res, {
    "Sharing a room should be ok": (r) => r.status === 200,
  });
  return res;
}

export function userShares(userId: string, rights: string[]): Shares {
  return { users: { [userId]: rights }, groups: {}, bookmarks: {} };
}

export function groupShares(groupId: string, rights: string[]): Shares {
  return { users: {}, groups: { [groupId]: rights }, bookmarks: {} };
}

export function noShares(): Shares {
  return { users: {}, groups: {}, bookmarks: {} };
}
