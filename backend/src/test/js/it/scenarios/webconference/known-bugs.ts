/*
 * Bugs of the backend that are still open. Each check states the expected behaviour and fails as long as the bug
 * is there. The scenario has no threshold so that it does not block the CI: when a bug is fixed, move its check to
 * the blocking scenario of its area (the one with a checks threshold).
 */
import { describe } from "https://jslib.k6.io/k6chaijs/4.3.4.0/index.js";
import { check } from "k6";
import http from "k6/http";
import { getHeaders } from "../../../node_modules/edifice-k6-commons/dist/index.js";
import {
  Actors,
  InitData,
  initSchools,
  login,
  pickActors,
} from "../../../utils/_init-utils.ts";
import {
  createRoomOrFail,
  deleteRoom,
  getAllMyRoomRights,
  uniqueName,
  updateRoom,
  webconfUrl,
} from "../../../utils/_room-utils.ts";
import { GUEST_PAGE_PATH, unknownToken } from "../../../utils/_guest-utils.ts";
import { anonymousParams } from "../../../utils/_webconference-utils.ts";
import {
  getRoomShareRightsOrFail,
  shareRoomOrFail,
  userShares,
} from "../../../utils/_share-utils.ts";

const maxDuration = __ENV.MAX_DURATION || "5m";
const schoolName = __ENV.DATA_SCHOOL_NAME || "Webconference known bugs";
const gracefulStop = parseInt(__ENV.GRACEFUL_STOP || "2s");

export const options = {
  setupTimeout: "1h",
  scenarios: {
    testKnownBugs: {
      executor: "per-vu-iterations",
      exec: "testKnownBugs",
      vus: 1,
      maxDuration: maxDuration,
      gracefulStop,
    },
  },
};

export function setup(): InitData {
  const holder: { data?: InitData } = {};
  describe("[Known-Bugs-Init] Initialize data", () => {
    holder.data = initSchools(schoolName);
  });
  return holder.data as InitData;
}

export function testKnownBugs(data: InitData) {
  const actors: Actors = pickActors(data);

  // BUG: RoomController.create refuses an empty name, RoomController.update never checks it and stores it.
  describe("[Known-Bugs] An update cannot empty the room name", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Room to empty"),
      structure: data.school.id,
    });
    check(updateRoom(room.id, { name: "", structure: data.school.id }), {
      "Update with an empty name should be refused": (r) => r.status === 400,
    });
  });

  // BUG: room_shares has no foreign key to room and DefaultRoomService.delete leaves the shares of the room.
  describe("[Known-Bugs] Deleting a room removes its shares", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Shared room to delete"),
      structure: data.school.id,
    });
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, userShares(actors.student.id, rights.contrib));
    deleteRoom(room.id);

    login(actors.student);
    check(getAllMyRoomRights(), {
      "Rights of a user should not list a deleted room": (r) =>
        r.status === 200 && (r.body as string).indexOf(room.id) < 0,
    });
  });

  // BUG: RoomController.shareResource reads "users", "groups" and "bookmarks" without checking them: the share
  // schema does not require them, and a missing one throws before any answer.
  describe("[Known-Bugs] A share without bookmarks gets an answer", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Room shared without bookmarks"),
      structure: data.school.id,
    });
    check(
      http.put(
        `${webconfUrl}/share/resource/${room.id}`,
        JSON.stringify({ users: {}, groups: {} }),
        { headers: getHeaders(), timeout: "10s" },
      ),
      {
        "Share without bookmarks should be answered": (r) =>
          r.status === 200 || r.status === 400,
      },
    );
  });

  // BUG: GuestController.join calls setExpectMultipart(true), which Vert.x 4 makes throw when the request has no
  // form content type: the guest gets an error (or no answer) instead of being sent back to the form.
  describe("[Known-Bugs] A guest join without form is sent back to the form", () => {
    const token = unknownToken();
    check(
      http.post(`${webconfUrl}/pub/${token}/join`, null, {
        ...anonymousParams(),
        timeout: "10s",
      }),
      {
        "Guest join without form should be sent back with the invalid name error":
          (r) =>
            r.status === 303 &&
            (r.headers["Location"] || "") ===
              `${GUEST_PAGE_PATH}${token}?error=invalid-name`,
      },
    );
  });
}
