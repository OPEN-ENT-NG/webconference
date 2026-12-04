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
  findRoom,
  getRoom,
  GUEST_LINK_PATTERN,
  isRefusedWith,
  listRoomsOrFail,
  parseJson,
  PEERTUBE_STREAM_LINK,
  Room,
  RoomPayload,
  STREAMING_LINK_NOT_ALLOWED,
  STRUCTURE_NOT_ALLOWED,
  uniqueName,
  updateRoom,
  webconfUrl,
} from "../../../utils/_room-utils.ts";

const maxDuration = __ENV.MAX_DURATION || "5m";
const schoolName = __ENV.DATA_SCHOOL_NAME || "Webconference room edition";
const gracefulStop = parseInt(__ENV.GRACEFUL_STOP || "2s");

export const options = {
  setupTimeout: "1h",
  thresholds: {
    checks: ["rate == 1.00"],
  },
  scenarios: {
    testRoomEdition: {
      executor: "per-vu-iterations",
      exec: "testRoomEdition",
      vus: 1,
      maxDuration: maxDuration,
      gracefulStop,
    },
  },
};

export function setup(): InitData {
  const holder: { data?: InitData } = {};
  describe("[Room-Edition-Init] Initialize data", () => {
    holder.data = initSchools(schoolName);
  });
  return holder.data as InitData;
}

export function testRoomEdition(data: InitData) {
  const actors: Actors = pickActors(data);

  describe("[Room-Edition] The owner updates the room settings", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Room to edit"),
      structure: data.school.id,
    });
    const newName = uniqueName("Edited room");
    const res = updateRoom(room.id, {
      name: newName,
      structure: data.school.id,
      allow_waiting_room: true,
      allow_streaming: true,
      streaming_link: "rtmps://peertube.example.org/edited",
      streaming_key: "edited-key",
    });
    const updated = parseJson<Room>(res);
    check(res, {
      "Owner should update the room": (r) => r.status === 200,
      "Updated room should have the new name": () => updated?.name === newName,
      "Updated room should have the waiting room": () =>
        updated?.allow_waiting_room === true,
      "Updated room should have the new streaming options": () =>
        updated?.allow_streaming === true &&
        updated?.streaming_link === "rtmps://peertube.example.org/edited" &&
        updated?.streaming_key === "edited-key",
      "Updated room should keep its owner": () =>
        updated?.owner === actors.teacher.id,
    });

    const read = parseJson<Room>(getRoom(room.id));
    check(read, {
      "Read room should have the new settings": (r) =>
        r?.name === newName && r?.allow_waiting_room === true,
    });
    check(findRoom(listRoomsOrFail(), room.id), {
      "Listed room should have the new streaming key": (r) =>
        r?.streaming_key === "edited-key",
    });
  });

  describe("[Room-Edition] Options left out of an update are turned off", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Room with options"),
      structure: data.school.id,
      allow_waiting_room: true,
      allow_streaming: true,
      streaming_link: PEERTUBE_STREAM_LINK,
      streaming_key: "key",
    });
    const res = updateRoom(room.id, {
      name: room.name,
      structure: data.school.id,
    });
    const updated = parseJson<Room>(res);
    check(res, {
      "Update without options should succeed": (r) => r.status === 200,
      "Update without options should turn the waiting room off": () =>
        updated?.allow_waiting_room === false,
      "Update without options should turn the streaming off": () =>
        updated?.allow_streaming === false &&
        !updated?.streaming_link &&
        !updated?.streaming_key,
    });
  });

  describe("[Room-Edition] The owner switches the guest link on and off", () => {
    login(actors.teacher);
    const payload: RoomPayload = {
      name: uniqueName("Room with guest link"),
      structure: data.school.id,
    };
    const room = createRoomOrFail(payload, false);
    const enabledRes = updateRoom(room.id, payload, true);
    const enabled = parseJson<Room>(enabledRes);
    if (!data.publicLinkAllowed) {
      check(enabledRes, {
        "Guest link should not be given when the platform forbids it": (r) =>
          r.status === 200 && enabled?.guest_link === undefined,
      });
      return;
    }
    check(enabledRes, {
      "Enabling the guest link should succeed": (r) => r.status === 200,
      "Enabled guest link should be given to the owner": () =>
        enabled?.guest_link_enabled === true &&
        !!enabled?.guest_link &&
        GUEST_LINK_PATTERN.test(enabled.guest_link),
      "Enabled guest link should open the next session": () =>
        enabled?.guest_link_state === "next",
      "Update should not expose the raw guest token": (r) =>
        (r.body as string).indexOf("guest_token") < 0,
    });

    const kept = parseJson<Room>(updateRoom(room.id, payload, true));
    check(kept, {
      "Saving a public room again should keep its guest link": (r) =>
        !!r?.guest_link && r.guest_link === enabled?.guest_link,
    });

    const disabledRes = updateRoom(room.id, payload, false);
    const disabled = parseJson<Room>(disabledRes);
    check(disabledRes, {
      "Disabling the guest link should succeed": (r) => r.status === 200,
      "Disabled guest link should not be given anymore": () =>
        disabled?.guest_link_enabled === false &&
        disabled?.guest_link === undefined,
    });

    const renewed = parseJson<Room>(updateRoom(room.id, payload, true));
    check(renewed, {
      "Enabling the guest link again should give a new link": (r) =>
        !!r?.guest_link && r.guest_link !== enabled?.guest_link,
    });
  });

  describe("[Room-Edition] Invalid updates are refused", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Room with invalid updates"),
      structure: data.school.id,
    });
    check(updateRoom(room.id, { structure: data.school.id }), {
      "Update without name should be refused": (r) => r.status === 400,
    });
    check(updateRoom(room.id, { name: uniqueName("No structure") }), {
      "Update without structure should be refused": (r) => r.status === 400,
    });
    check(
      http.put(`${webconfUrl}/rooms/${room.id}/false`, "not json", {
        headers: getHeaders(),
      }),
      {
        "Update with a body that is not JSON should be refused": (r) =>
          r.status === 400,
      },
    );
    check(
      updateRoom(room.id, {
        name: uniqueName("Moved room"),
        structure: data.otherSchool.id,
      }),
      {
        "Update to a structure of someone else should be refused": (r) =>
          isRefusedWith(r, STRUCTURE_NOT_ALLOWED),
      },
    );
    check(
      updateRoom(room.id, {
        name: uniqueName("Streaming elsewhere"),
        structure: data.school.id,
        allow_streaming: true,
        streaming_link: "rtmp://peertube@evil.example/live",
        streaming_key: "key",
      }),
      {
        "Update with a stream link that is not allowed should be refused": (
          r,
        ) => isRefusedWith(r, STREAMING_LINK_NOT_ALLOWED),
      },
    );
    check(parseJson<Room>(getRoom(room.id)), {
      "Refused updates should leave the room unchanged": (r) =>
        r?.name === room.name &&
        r?.structure === data.school.id &&
        r?.allow_streaming !== true,
    });
  });

  describe("[Room-Edition] Users who do not manage the room cannot update it", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Room of someone else"),
      structure: data.school.id,
    });
    const update: RoomPayload = {
      name: uniqueName("Hijacked room"),
      structure: data.school.id,
    };

    login(actors.teacher2);
    check(updateRoom(room.id, update), {
      "Teacher of the same school without share should not update the room": (
        r,
      ) => r.status === 401,
    });
    login(actors.otherTeacher);
    check(updateRoom(room.id, update), {
      "Teacher of another structure should not update the room": (r) =>
        r.status === 401,
    });
    login(actors.relative);
    check(updateRoom(room.id, update), {
      "Relative without the module rights should not update the room": (r) =>
        r.status === 401,
    });

    login(actors.teacher);
    check(parseJson<Room>(getRoom(room.id)), {
      "Room should be unchanged after the refused updates": (r) =>
        r?.name === room.name,
    });
  });
}
