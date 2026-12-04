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
  createRoom,
  createRoomOrFail,
  deleteRoom,
  endSession,
  findRoom,
  getAllMyRoomRights,
  getMeetingInfo,
  getRoom,
  getRoomRightsOrFail,
  getRunning,
  listRoomsOrFail,
  parseJson,
  PEERTUBE_STREAM_LINK,
  regenerateGuestLink,
  Room,
  RoomPayload,
  sendInvitation,
  uniqueName,
  updateRoom,
} from "../../../utils/_room-utils.ts";
import {
  getRoomShares,
  getRoomShareRightsOrFail,
  getRoomSharesOrFail,
  groupShares,
  noShares,
  shareRoom,
  shareRoomOrFail,
  userShares,
} from "../../../utils/_share-utils.ts";
import { getHomePage } from "../../../utils/_webconference-utils.ts";

const maxDuration = __ENV.MAX_DURATION || "5m";
const schoolName = __ENV.DATA_SCHOOL_NAME || "Webconference room rights";
const gracefulStop = parseInt(__ENV.GRACEFUL_STOP || "2s");

const CONTRIB_BEHAVIOUR =
  "fr-openent-webConference-controller-RoomController|initContribSharingRight";
const MANAGER_BEHAVIOUR =
  "fr-openent-webConference-controller-RoomController|initManagerSharingRight";

export const options = {
  setupTimeout: "1h",
  thresholds: {
    checks: ["rate == 1.00"],
  },
  scenarios: {
    testRoomRights: {
      executor: "per-vu-iterations",
      exec: "testRoomRights",
      vus: 1,
      maxDuration: maxDuration,
      gracefulStop,
    },
  },
};

export function setup(): InitData {
  const holder: { data?: InitData } = {};
  describe("[Room-Rights-Init] Initialize data", () => {
    holder.data = initSchools(schoolName);
  });
  return holder.data as InitData;
}

function createSharedRoom(data: InitData): Room {
  return createRoomOrFail(
    {
      name: uniqueName("Shared room"),
      structure: data.school.id,
      allow_streaming: true,
      streaming_link: PEERTUBE_STREAM_LINK,
      streaming_key: "secret-stream-key",
    },
    true,
  );
}

function hasRight(roomId: string, action: string): boolean {
  return getRoomRightsOrFail().some(
    (right) => right.resource_id === roomId && right.action === action,
  );
}

export function testRoomRights(data: InitData) {
  const actors: Actors = pickActors(data);

  describe("[Room-Rights] A user without the create workflow cannot create a room", () => {
    login(actors.relative);
    check(getHomePage(), {
      "User with the view workflow should open the module": (r) =>
        r.status === 200,
    });
    check(
      createRoom({ name: uniqueName("Forbidden"), structure: data.school.id }),
      {
        "User without the create workflow should not create a room": (r) =>
          r.status === 401,
      },
    );
  });

  describe("[Room-Rights] A user without any workflow of the module can neither open it nor create a room", () => {
    login(actors.otherRelative);
    check(getHomePage(), {
      "User without the view workflow should not open the module": (r) =>
        r.status === 401,
    });
    check(
      createRoom({
        name: uniqueName("Forbidden"),
        structure: data.otherSchool.id,
      }),
      {
        "User without any workflow should not create a room": (r) =>
          r.status === 401,
      },
    );
  });

  describe("[Room-Rights] A contributor uses the room but cannot manage it", () => {
    login(actors.teacher);
    const room = createSharedRoom(data);
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, userShares(actors.student.id, rights.contrib));
    check(getRoomSharesOrFail(room.id), {
      "Owner should see the contributor in the shares": (s) =>
        (s.users.checked[actors.student.id] || []).indexOf(CONTRIB_BEHAVIOUR) >=
        0,
    });

    login(actors.student);
    const listed = findRoom(listRoomsOrFail(), room.id);
    check(listed, {
      "Contributor should find the room in the list": (r) => !!r,
      "Listed room should not give the streaming key to a contributor": (r) =>
        !!r && r.streaming_key === undefined,
      "Listed room should not give the guest link to a contributor": (r) =>
        !!r && r.guest_link === undefined,
    });
    check(hasRight(room.id, CONTRIB_BEHAVIOUR), {
      "Contributor rights should include the room": (has) => has,
    });
    check(getRoom(room.id), {
      "Contributor should read the room": (r) => r.status === 200,
    });
    check(getRunning(room.id), {
      "Contributor should ask whether the session runs": (r) =>
        r.status === 204,
    });
    check(getMeetingInfo(room.id), {
      "Contributor should ask for the meeting information": (r) =>
        r.status === 204,
    });
    check(endSession(room.id), {
      "Contributor should end the session": (r) => r.status === 204,
    });
    check(updateRoom(room.id, { name: "Renamed", structure: data.school.id }), {
      "Contributor should not update the room": (r) => r.status === 401,
    });
    check(getRoomShares(room.id), {
      "Contributor should not read the shares": (r) => r.status === 401,
    });
    check(shareRoom(room.id, userShares(actors.student2.id, rights.manager)), {
      "Contributor should not share the room": (r) => r.status === 401,
    });
    check(regenerateGuestLink(room.id), {
      "Contributor should not regenerate the guest link": (r) =>
        r.status === 401,
    });
    check(sendInvitation(room.id, { invitees: [actors.student2.id] }), {
      "Contributor should not send invitations": (r) => r.status === 401,
    });
    check(deleteRoom(room.id), {
      "Contributor should not delete the room": (r) => r.status === 401,
    });
  });

  describe("[Room-Rights] A manager manages the room", () => {
    login(actors.teacher);
    const room = createSharedRoom(data);
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, userShares(actors.student.id, rights.manager));

    login(actors.student);
    const listed = findRoom(listRoomsOrFail(), room.id);
    check(listed, {
      "Manager should find the room in the list": (r) => !!r,
      "Listed room should give the streaming key to a manager": (r) =>
        r?.streaming_key === "secret-stream-key",
      "Listed room should give the guest link to a manager": (r) =>
        data.publicLinkAllowed
          ? !!r?.guest_link && r.guest_link === room.guest_link
          : r?.guest_link === undefined,
    });
    check(hasRight(room.id, MANAGER_BEHAVIOUR), {
      "Manager rights should include the room": (has) => has,
    });
    const update: RoomPayload = {
      name: uniqueName("Renamed by a manager"),
      structure: data.school.id,
    };
    check(updateRoom(room.id, update, true), {
      "Manager should update the room": (r) => r.status === 200,
    });
    check(getRoomShares(room.id), {
      "Manager should read the shares": (r) => r.status === 200,
    });
    if (data.publicLinkAllowed) {
      check(regenerateGuestLink(room.id), {
        "Manager should regenerate the guest link": (r) => r.status === 200,
      });
    }

    login(actors.teacher);
    check(parseJson<Room>(getRoom(room.id)), {
      "Owner should see the update of the manager": (r) =>
        r?.name === update.name,
    });
    check(
      updateRoom(room.id, { name: room.name, structure: data.school.id }, true),
      {
        "Owner should still update a room he shared": (r) => r.status === 200,
      },
    );
  });

  describe("[Room-Rights] Sharing with a group gives access to its members", () => {
    login(actors.teacher);
    const room = createSharedRoom(data);
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, groupShares(data.studentGroupId, rights.contrib));

    login(actors.student2);
    check(findRoom(listRoomsOrFail(), room.id), {
      "Member of the shared group should find the room in the list": (r) => !!r,
    });
    check(getRoom(room.id), {
      "Member of the shared group should read the room": (r) =>
        r.status === 200,
    });

    login(actors.teacher2);
    check(getRoom(room.id), {
      "User outside the shared group should not read the room": (r) =>
        r.status === 401,
    });
  });

  describe("[Room-Rights] A contributor without the create workflow cannot open the room details", () => {
    login(actors.teacher);
    const room = createSharedRoom(data);
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, userShares(actors.relative.id, rights.contrib));

    login(actors.relative);
    check(findRoom(listRoomsOrFail(), room.id), {
      "Contributor without the create workflow should find the room in the list":
        (r) => !!r,
    });
    // RoomFilter also requires the create workflow: such users only join through the join link.
    check(getRoom(room.id), {
      "Contributor without the create workflow should not read the room": (r) =>
        r.status === 401,
    });
  });

  describe("[Room-Rights] Users with no share can neither see nor use the room", () => {
    login(actors.teacher);
    const room = createSharedRoom(data);
    const rights = getRoomShareRightsOrFail(room.id);

    for (const user of [actors.teacher2, actors.otherTeacher]) {
      login(user);
      const who =
        user.id === actors.teacher2.id
          ? "Teacher of the same school"
          : "Teacher of another structure";
      check(findRoom(listRoomsOrFail(), room.id), {
        [`${who} should not find the room in the list`]: (r) => r === undefined,
      });
      check(getAllMyRoomRights(), {
        [`${who} should have no right on the room`]: (r) =>
          (r.body as string).indexOf(room.id) < 0,
      });
      check(getRoom(room.id), {
        [`${who} should not read the room`]: (r) => r.status === 401,
      });
      check(getRunning(room.id), {
        [`${who} should not ask whether the session runs`]: (r) =>
          r.status === 401,
      });
      check(endSession(room.id), {
        [`${who} should not end the session`]: (r) => r.status === 401,
      });
      check(getRoomShares(room.id), {
        [`${who} should not read the shares`]: (r) => r.status === 401,
      });
      check(shareRoom(room.id, userShares(user.id, rights.manager)), {
        [`${who} should not share the room with himself`]: (r) =>
          r.status === 401,
      });
    }
  });

  describe("[Room-Rights] Removing the shares removes the access", () => {
    login(actors.teacher);
    const room = createSharedRoom(data);
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, userShares(actors.student.id, rights.contrib));

    login(actors.student);
    check(getRoom(room.id), {
      "Contributor should read the room before the unsharing": (r) =>
        r.status === 200,
    });

    login(actors.teacher);
    shareRoomOrFail(room.id, noShares());

    login(actors.student);
    check(getRoom(room.id), {
      "Former contributor should not read the room anymore": (r) =>
        r.status === 401,
    });
    check(findRoom(listRoomsOrFail(), room.id), {
      "Former contributor should not find the room in the list anymore": (r) =>
        r === undefined,
    });
  });
}
