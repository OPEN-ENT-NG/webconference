import { describe } from "https://jslib.k6.io/k6chaijs/4.3.4.0/index.js";
import { check } from "k6";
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
  findRoom,
  getRoom,
  listRoomsOrFail,
  uniqueName,
} from "../../../utils/_room-utils.ts";
import {
  getRoomShareRightsOrFail,
  shareRoomOrFail,
} from "../../../utils/_share-utils.ts";

const maxDuration = __ENV.MAX_DURATION || "5m";
const schoolName = __ENV.DATA_SCHOOL_NAME || "Webconference room deletion";
const gracefulStop = parseInt(__ENV.GRACEFUL_STOP || "2s");

export const options = {
  setupTimeout: "1h",
  thresholds: {
    checks: ["rate == 1.00"],
  },
  scenarios: {
    testRoomDeletion: {
      executor: "per-vu-iterations",
      exec: "testRoomDeletion",
      vus: 1,
      maxDuration: maxDuration,
      gracefulStop,
    },
  },
};

export function setup(): InitData {
  const holder: { data?: InitData } = {};
  describe("[Room-Deletion-Init] Initialize data", () => {
    holder.data = initSchools(schoolName);
  });
  return holder.data as InitData;
}

export function testRoomDeletion(data: InitData) {
  const actors: Actors = pickActors(data);

  describe("[Room-Deletion] The owner deletes the room", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Room to delete"),
      structure: data.school.id,
    });
    check(deleteRoom(room.id), {
      "Owner should delete the room": (r) => r.status === 200,
    });
    check(getRoom(room.id), {
      "Deleted room should not be readable anymore": (r) => r.status === 401,
    });
    check(findRoom(listRoomsOrFail(), room.id), {
      "Deleted room should not be listed anymore": (r) => r === undefined,
    });
    check(deleteRoom(room.id), {
      "Deleting a deleted room again should be refused": (r) =>
        r.status === 401,
    });
  });

  describe("[Room-Deletion] Users who do not manage the room cannot delete it", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Room nobody else deletes"),
      structure: data.school.id,
    });

    login(actors.teacher2);
    check(deleteRoom(room.id), {
      "Teacher of the same school without share should not delete the room": (
        r,
      ) => r.status === 401,
    });
    login(actors.otherTeacher);
    check(deleteRoom(room.id), {
      "Teacher of another structure should not delete the room": (r) =>
        r.status === 401,
    });
    login(actors.relative);
    check(deleteRoom(room.id), {
      "Relative without the module rights should not delete the room": (r) =>
        r.status === 401,
    });

    login(actors.teacher);
    check(getRoom(room.id), {
      "Room should still exist after the refused deletions": (r) =>
        r.status === 200,
    });
  });

  describe("[Room-Deletion] A contributor cannot delete the room, a manager can", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Shared room to delete"),
      structure: data.school.id,
    });
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, {
      users: { [actors.student.id]: rights.contrib },
      groups: {},
      bookmarks: {},
    });

    login(actors.student);
    check(deleteRoom(room.id), {
      "Contributor should not delete the room": (r) => r.status === 401,
    });

    login(actors.teacher);
    shareRoomOrFail(room.id, {
      users: { [actors.student2.id]: rights.manager },
      groups: {},
      bookmarks: {},
    });

    login(actors.student2);
    check(deleteRoom(room.id), {
      "Manager should delete the room": (r) => r.status === 200,
    });

    login(actors.teacher);
    check(getRoom(room.id), {
      "Room deleted by a manager should be gone for its owner": (r) =>
        r.status === 401,
    });
  });
}
