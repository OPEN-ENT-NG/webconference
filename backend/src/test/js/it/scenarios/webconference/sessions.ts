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
  createStreaming,
  endSession,
  getJoinStatus,
  getMeetingInfo,
  getRoomAction,
  getRunning,
  getStructureOpenedRooms,
  joinRoom,
  openRoomLink,
  parseJson,
  PEERTUBE_STREAM_LINK,
  Room,
  startStream,
  stopStream,
  uniqueName,
  unknownRoomId,
} from "../../../utils/_room-utils.ts";
import {
  getRoomShareRightsOrFail,
  shareRoomOrFail,
  userShares,
} from "../../../utils/_share-utils.ts";

const maxDuration = __ENV.MAX_DURATION || "5m";
const schoolName = __ENV.DATA_SCHOOL_NAME || "Webconference sessions";
const gracefulStop = parseInt(__ENV.GRACEFUL_STOP || "2s");

export const options = {
  setupTimeout: "1h",
  thresholds: {
    checks: ["rate == 1.00"],
  },
  scenarios: {
    testSessions: {
      executor: "per-vu-iterations",
      exec: "testSessions",
      vus: 1,
      maxDuration: maxDuration,
      gracefulStop,
    },
  },
};

export function setup(): InitData {
  const holder: { data?: InitData } = {};
  describe("[Sessions-Init] Initialize data", () => {
    holder.data = initSchools(schoolName);
  });
  return holder.data as InitData;
}

function createStreamingRoom(data: InitData): Room {
  return createRoomOrFail({
    name: uniqueName("Session room"),
    structure: data.school.id,
    allow_streaming: true,
    streaming_link: PEERTUBE_STREAM_LINK,
    streaming_key: "session-key",
  });
}

export function testSessions(data: InitData) {
  const actors: Actors = pickActors(data);

  describe("[Sessions] A room without session tells it has none", () => {
    login(actors.teacher);
    const room = createStreamingRoom(data);
    check(getRunning(room.id), {
      "Running state of a room without session should be empty": (r) =>
        r.status === 204,
    });
    check(getMeetingInfo(room.id), {
      "Meeting information of a room without session should be empty": (r) =>
        r.status === 204,
    });
    check(endSession(room.id), {
      "Ending a room without session should do nothing": (r) =>
        r.status === 204,
    });
    check(getJoinStatus(room.id), {
      "Join status of a room without session should be closed": (r) =>
        r.status === 200 && parseJson<{ opened: boolean }>(r)?.opened === false,
    });
    check(createStreaming(room.id), {
      "Stream creation in a room without session should be empty": (r) =>
        r.status === 204,
    });
  });

  describe("[Sessions] Any user of the platform may wait for a room", () => {
    login(actors.teacher);
    const room = createStreamingRoom(data);
    for (const [who, user] of [
      ["Relative of the school", actors.relative],
      ["Teacher of another structure", actors.otherTeacher],
    ] as const) {
      login(user);
      check(getJoinStatus(room.id), {
        [`${who} should get the join status of the room`]: (r) =>
          r.status === 200 &&
          parseJson<{ opened: boolean }>(r)?.opened === false,
      });
    }
    check(getJoinStatus(unknownRoomId()), {
      "Join status of an unknown room should not be found": (r) =>
        r.status === 404,
    });
    check(joinRoom(unknownRoomId()), {
      "Joining an unknown room should not be found": (r) => r.status === 404,
    });
  });

  describe("[Sessions] A link to a room or to its actions changes nothing by itself", () => {
    login(actors.teacher);
    const room = createStreamingRoom(data);
    const link = openRoomLink(room.id);
    check(link, {
      "Link to the room should lead to its join page": (r) =>
        r.status === 302 &&
        ((r.headers["Location"] || "") as string).endsWith(
          `/webconference/join/${room.id}`,
        ),
    });
    for (const action of ["end", "stream/start", "stream/stop"]) {
      check(getRoomAction(room.id, action), {
        [`GET on ${action} should not be served`]: (r) => r.status === 404,
      });
    }
    check(getRunning(room.id), {
      "Links should not open a session": (r) => r.status === 204,
    });
  });

  describe("[Sessions] Opened rooms of the structure are listed to its members only", () => {
    login(actors.teacher);
    const room = createStreamingRoom(data);
    const ownerRes = getStructureOpenedRooms(room.id);
    const openedRooms =
      parseJson<Array<{ id: string; roomName: string }>>(ownerRes);
    check(ownerRes, {
      "Owner should get the opened rooms of the structure": (r) =>
        r.status === 200 && Array.isArray(openedRooms),
      "Room without session should not be listed as opened": () =>
        !!openedRooms &&
        openedRooms.every((opened) => opened.roomName !== room.name),
    });

    login(actors.relative);
    check(getStructureOpenedRooms(room.id), {
      "Member of the structure should get the opened rooms": (r) =>
        r.status === 200,
    });
    login(actors.otherTeacher);
    check(getStructureOpenedRooms(room.id), {
      "User of another structure should not get the opened rooms": (r) =>
        r.status === 403,
    });
    check(getStructureOpenedRooms(unknownRoomId()), {
      "Opened rooms of an unknown room should not be found": (r) =>
        r.status === 404,
    });
  });

  describe("[Sessions] Session routes are refused to users with no share", () => {
    login(actors.teacher);
    const room = createStreamingRoom(data);
    for (const [who, user] of [
      ["Teacher of the same school", actors.teacher2],
      ["Teacher of another structure", actors.otherTeacher],
    ] as const) {
      login(user);
      check(getRunning(room.id), {
        [`${who} should not get the running state`]: (r) => r.status === 401,
      });
      check(getMeetingInfo(room.id), {
        [`${who} should not get the meeting information`]: (r) =>
          r.status === 401,
      });
      check(endSession(room.id), {
        [`${who} should not end the session`]: (r) => r.status === 401,
      });
      check(startStream(room.id), {
        [`${who} should not start the stream`]: (r) => r.status === 401,
      });
      check(stopStream(room.id), {
        [`${who} should not stop the stream`]: (r) => r.status === 401,
      });
      check(createStreaming(room.id), {
        [`${who} with the stream workflow should not create a stream`]: (r) =>
          r.status === 401,
      });
    }
    login(actors.relative);
    check(createStreaming(room.id), {
      "User without the stream workflow should not create a stream": (r) =>
        r.status === 401,
    });
  });

  describe("[Sessions] A contributor uses the session routes", () => {
    login(actors.teacher);
    const room = createStreamingRoom(data);
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, userShares(actors.student.id, rights.contrib));

    login(actors.student);
    check(getRunning(room.id), {
      "Contributor should get the running state": (r) => r.status === 204,
    });
    check(endSession(room.id), {
      "Contributor should end a room without session": (r) => r.status === 204,
    });
    check(createStreaming(room.id), {
      "Contributor should create a stream in a room without session": (r) =>
        r.status === 204,
    });
  });

  if (data.videoProvider) {
    console.log(
      "A video provider is configured: the checks of the routes that need BigBlueButton are skipped",
    );
    return;
  }

  describe("[Sessions] Without video provider no session can start", () => {
    login(actors.teacher);
    const room = createStreamingRoom(data);
    check(joinRoom(room.id), {
      "Owner joining without video provider should get an error": (r) =>
        r.status === 500,
      "Owner joining without video provider should get no address to open": (
        r,
      ) => !parseJson<{ url?: string }>(r)?.url,
    });
    check(startStream(room.id), {
      "Starting the stream without video provider should fail": (r) =>
        r.status === 500,
    });
    check(stopStream(room.id), {
      "Stopping the stream without video provider should fail": (r) =>
        r.status === 500,
    });
    check(getJoinStatus(room.id), {
      "Failed join should leave the room closed": (r) =>
        parseJson<{ opened: boolean }>(r)?.opened === false,
    });
    check(getRunning(room.id), {
      "Failed join should not create a session": (r) => r.status === 204,
    });

    login(actors.otherTeacher);
    check(joinRoom(room.id), {
      "Attendee joining without video provider should get an error": (r) =>
        r.status === 500,
    });
  });
}
