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
  findRoom,
  getRoom,
  GUEST_LINK_PATTERN,
  isRefusedWith,
  listRoomsOrFail,
  parseJson,
  PEERTUBE_STREAM_LINK,
  Room,
  STREAMING_KEY_INVALID,
  STREAMING_LINK_NOT_ALLOWED,
  STRUCTURE_NOT_ALLOWED,
  uniqueName,
  unknownRoomId,
} from "../../../utils/_room-utils.ts";

const maxDuration = __ENV.MAX_DURATION || "5m";
const schoolName = __ENV.DATA_SCHOOL_NAME || "Webconference room creation";
const gracefulStop = parseInt(__ENV.GRACEFUL_STOP || "2s");

export const options = {
  setupTimeout: "1h",
  thresholds: {
    checks: ["rate == 1.00"],
  },
  scenarios: {
    testRoomCreation: {
      executor: "per-vu-iterations",
      exec: "testRoomCreation",
      vus: 1,
      maxDuration: maxDuration,
      gracefulStop,
    },
  },
};

export function setup(): InitData {
  const holder: { data?: InitData } = {};
  describe("[Room-Creation-Init] Initialize data", () => {
    holder.data = initSchools(schoolName);
  });
  return holder.data as InitData;
}

export function testRoomCreation(data: InitData) {
  const actors: Actors = pickActors(data);

  describe("[Room-Creation] A teacher creates a room with every option", () => {
    login(actors.teacher);
    const name = uniqueName("Full room");
    const res = createRoom({
      name,
      structure: data.school.id,
      allow_waiting_room: true,
      allow_streaming: true,
      streaming_link: PEERTUBE_STREAM_LINK,
      streaming_key: "stream-key",
    });
    const room = parseJson<Room>(res);
    check(res, {
      "Room creation should succeed": (r) => r.status === 200,
      "Created room should have a UUID": () =>
        !!room && /^[0-9a-f-]{36}$/.test(room.id),
      "Created room should keep its name": () => room?.name === name,
      "Created room should belong to its creator": () =>
        room?.owner === actors.teacher.id,
      "Created room should be attached to the chosen structure": () =>
        room?.structure === data.school.id,
      "Created room should keep the waiting room option": () =>
        room?.allow_waiting_room === true,
      "Created room should keep the streaming options": () =>
        room?.allow_streaming === true &&
        room?.streaming_link === PEERTUBE_STREAM_LINK &&
        room?.streaming_key === "stream-key",
      "Created room should have a join link": () =>
        !!room?.link &&
        room.link.endsWith(`/webconference/rooms/${room.id}/join`),
      "Created room should have no session yet": () =>
        !!room && !room.active_session && room.sessions === 0,
      "Created room should not expose the BigBlueButton passwords": (r) =>
        (r.body as string).indexOf("moderator_pw") < 0 &&
        (r.body as string).indexOf("attendee_pw") < 0,
    });
  });

  describe("[Room-Creation] A room created with a name and a structure only has every option off", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Minimal room"),
      structure: data.school.id,
    });
    check(room, {
      "Minimal room should have no waiting room": (r) =>
        r.allow_waiting_room !== true,
      "Minimal room should have no streaming": (r) =>
        r.allow_streaming !== true && !r.streaming_link && !r.streaming_key,
      "Minimal room should have no guest link": (r) =>
        r.guest_link_enabled === false && r.guest_link === undefined,
    });
  });

  describe("[Room-Creation] Invalid rooms are refused", () => {
    login(actors.teacher);
    check(createRoom({ structure: data.school.id }), {
      "Room without name should be refused": (r) => r.status === 400,
    });
    check(createRoom({ name: uniqueName("No structure") }), {
      "Room without structure should be refused": (r) => r.status === 400,
    });
    check(createRoom({ name: "", structure: data.school.id }), {
      "Room with an empty name should be refused": (r) => r.status === 400,
    });
    check(createRoom({ name: "x".repeat(251), structure: data.school.id }), {
      "Room with a name longer than 250 characters should be refused": (r) =>
        r.status === 400,
    });
    check(createRoom({ name: 42, structure: data.school.id } as any), {
      "Room with a name that is not a string should be refused": (r) =>
        r.status === 400,
    });
  });

  describe("[Room-Creation] A room can only be attached to a structure of its owner", () => {
    login(actors.teacher);
    check(
      createRoom({
        name: uniqueName("Room in another structure"),
        structure: data.otherSchool.id,
      }),
      {
        "Room attached to a structure of someone else should be refused": (r) =>
          isRefusedWith(r, STRUCTURE_NOT_ALLOWED),
      },
    );
  });

  describe("[Room-Creation] The stream must go to a PeerTube server with a valid key", () => {
    login(actors.teacher);
    const streamingRoom = (link: string, key: string) =>
      createRoom({
        name: uniqueName("Streaming room"),
        structure: data.school.id,
        allow_streaming: true,
        streaming_link: link,
        streaming_key: key,
      });
    for (const [what, link] of [
      ["that is not RTMP", "https://peertube.example.org/live"],
      ["to a server that is not PeerTube", "rtmp://stream.example.com/live"],
      ["with PeerTube in its path only", "rtmp://evil.example/peertube"],
      ["with PeerTube in its query only", "rtmp://evil.example/live?peertube"],
      ["with PeerTube as user info", "rtmp://peertube@evil.example/live"],
    ] as const) {
      check(streamingRoom(link, "stream-key"), {
        [`Room with a stream link ${what} should be refused`]: (r) =>
          isRefusedWith(r, STREAMING_LINK_NOT_ALLOWED),
      });
    }
    check(streamingRoom(PEERTUBE_STREAM_LINK, "key/../other?x=1"), {
      "Room with a stream key holding a path or a query should be refused": (
        r,
      ) => isRefusedWith(r, STREAMING_KEY_INVALID),
    });
  });

  describe("[Room-Creation] The guest link is created only when asked and allowed", () => {
    login(actors.teacher);
    const publicRoomRes = createRoom(
      { name: uniqueName("Public room"), structure: data.school.id },
      true,
    );
    const publicRoom = parseJson<Room>(publicRoomRes);
    const privateRoom = createRoomOrFail(
      { name: uniqueName("Private room"), structure: data.school.id },
      false,
    );
    if (data.publicLinkAllowed) {
      check(publicRoomRes, {
        "Room asked public should be created": (r) => r.status === 200,
        "Room asked public should have its guest link enabled": () =>
          publicRoom?.guest_link_enabled === true,
        "Room asked public should get a guest link": () =>
          !!publicRoom?.guest_link &&
          GUEST_LINK_PATTERN.test(publicRoom.guest_link),
        "Guest link of a new room should open the next session": () =>
          publicRoom?.guest_link_state === "next",
        "Created room should not expose the raw guest token": (r) =>
          (r.body as string).indexOf("guest_token") < 0 &&
          (r.body as string).indexOf("guest_session") < 0,
      });
    } else {
      check(publicRoomRes, {
        "Room asked public should be created without guest link when the platform forbids it":
          (r) =>
            r.status === 200 &&
            publicRoom?.guest_link_enabled === false &&
            publicRoom?.guest_link === undefined,
      });
    }
    check(privateRoom, {
      "Room not asked public should have no guest link": (r) =>
        r.guest_link_enabled === false && r.guest_link === undefined,
    });
  });

  describe("[Room-Creation] The owner lists and reads the room", () => {
    login(actors.teacher);
    const created = createRoomOrFail(
      {
        name: uniqueName("Listed room"),
        structure: data.school.id,
        allow_streaming: true,
        streaming_link: "rtmps://live.peertube.example.org/live",
        streaming_key: "listed-key",
      },
      true,
    );
    const listed = findRoom(listRoomsOrFail(), created.id);
    check(listed, {
      "Owner should find the room in the list": (r) => !!r,
      "Listed room should give its owner": (r) =>
        r?.owner_id === actors.teacher.id,
      "Listed room should give the streaming key to its owner": (r) =>
        r?.streaming_key === "listed-key",
      "Listed room should give the guest link to its owner": (r) =>
        data.publicLinkAllowed
          ? r?.guest_link === created.guest_link
          : r?.guest_link === undefined,
    });

    const res = getRoom(created.id);
    const room = parseJson<Room>(res);
    check(res, {
      "Owner should read the room": (r) => r.status === 200,
      "Read room should be the created one": () =>
        room?.id === created.id && room?.name === created.name,
      "Read room should not expose the streaming key": () =>
        !!room && room.streaming_key === undefined,
      "Read room should not expose the guest token": (r) =>
        (r.body as string).indexOf("guest_token") < 0 &&
        (r.body as string).indexOf("guest_session") < 0,
      "Read room should not expose the BigBlueButton passwords": (r) =>
        (r.body as string).indexOf("moderator_pw") < 0 &&
        (r.body as string).indexOf("attendee_pw") < 0,
    });
  });

  describe("[Room-Creation] An unknown room cannot be read", () => {
    login(actors.teacher);
    check(getRoom(unknownRoomId()), {
      "Reading an unknown room should be refused": (r) => r.status === 401,
    });
  });
}
