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
  findRoom,
  getRoom,
  GUEST_LINK_PATTERN,
  listRoomsOrFail,
  parseJson,
  regenerateGuestLink,
  Room,
  RoomPayload,
  uniqueName,
  updateRoom,
} from "../../../utils/_room-utils.ts";
import {
  getRoomShareRightsOrFail,
  shareRoomOrFail,
  userShares,
} from "../../../utils/_share-utils.ts";
import {
  getGuestPage,
  getGuestStatus,
  GUEST_PAGE_PATH,
  hasGuestHeaders,
  joinAsGuest,
  locationOf,
  showsInvalidNameError,
  showsJoinForm,
  showsUnavailableError,
  showsWaitingMessage,
  tokenOf,
  unknownToken,
} from "../../../utils/_guest-utils.ts";
import { getAllowsPublic } from "../../../utils/_webconference-utils.ts";

const maxDuration = __ENV.MAX_DURATION || "5m";
const schoolName = __ENV.DATA_SCHOOL_NAME || "Webconference guest link";
const gracefulStop = parseInt(__ENV.GRACEFUL_STOP || "2s");

export const options = {
  setupTimeout: "1h",
  thresholds: {
    checks: ["rate == 1.00"],
  },
  scenarios: {
    testGuestLink: {
      executor: "per-vu-iterations",
      exec: "testGuestLink",
      vus: 1,
      maxDuration: maxDuration,
      gracefulStop,
    },
  },
};

export function setup(): InitData {
  const holder: { data?: InitData } = {};
  describe("[Guest-Link-Init] Initialize data", () => {
    holder.data = initSchools(schoolName);
  });
  return holder.data as InitData;
}

function createPublicRoom(data: InitData): Room {
  return createRoomOrFail(
    { name: uniqueName("Guest room"), structure: data.school.id },
    true,
  );
}

export function testGuestLink(data: InitData) {
  const actors: Actors = pickActors(data);

  describe("[Guest-Link] The module tells whether rooms may have a guest link", () => {
    login(actors.teacher);
    check(getAllowsPublic(), {
      "Public link flag should be readable": (r) => r.status === 200,
      "Public link flag should be a boolean": (r) => {
        const flag = parseJson<{ allow_public_link: unknown }>(r);
        return (
          !!flag &&
          ["true", "false"].indexOf(String(flag.allow_public_link)) >= 0
        );
      },
    });
  });

  describe("[Guest-Link] An unknown or malformed link shows the expired page", () => {
    const unknown = getGuestPage(unknownToken());
    check(unknown, {
      "Guest page of an unknown link should answer": (r) => r.status === 200,
      "Guest page of an unknown link should say it expired": (r) =>
        !showsJoinForm(r),
      "Guest page should not be cached, sent as referrer nor indexed": (r) =>
        hasGuestHeaders(r),
      "Guest page should forbid scripts that are not its own": (r) => {
        const csp = (r.headers["Content-Security-Policy"] || "") as string;
        return (
          csp.indexOf("default-src 'none'") >= 0 &&
          csp.indexOf("script-src 'nonce-") >= 0 &&
          csp.indexOf("frame-ancestors 'none'") >= 0
        );
      },
    });
    check(getGuestPage("not-a-token"), {
      "Guest page of a malformed link should say it expired": (r) =>
        r.status === 200 && !showsJoinForm(r),
    });
    check(getGuestStatus(unknownToken()), {
      "Status of an unknown link should be expired": (r) =>
        r.status === 200 &&
        parseJson<{ state: string }>(r)?.state === "expired",
      "Status of a link should not be cached": (r) => hasGuestHeaders(r),
    });
    check(getGuestStatus("not-a-token"), {
      "Status of a malformed link should be expired": (r) =>
        r.status === 200 &&
        parseJson<{ state: string }>(r)?.state === "expired",
    });
  });

  describe("[Guest-Link] A guest name must be given and short", () => {
    const token = unknownToken();
    for (const [label, name] of [
      ["missing", undefined],
      ["empty", ""],
      ["blank", "   "],
      ["longer than 64 characters", "x".repeat(65)],
      ["made of control characters only", "\u0007\u200e\u202e"],
    ] as Array<[string, string | undefined]>) {
      check(joinAsGuest(token, name), {
        [`Guest with a ${label} name should be sent back to the form with an error`]:
          (r) =>
            r.status === 303 &&
            locationOf(r) === `${GUEST_PAGE_PATH}${token}?error=invalid-name`,
      });
    }
    check(joinAsGuest(token, "x".repeat(64)), {
      "Guest with a 64 characters name on an unknown link should be sent back to the page":
        (r) =>
          r.status === 303 && locationOf(r) === `${GUEST_PAGE_PATH}${token}`,
    });
    check(joinAsGuest("not-a-token", "Guest"), {
      "Guest on a malformed link should be sent back to an invalid page": (r) =>
        r.status === 303 && locationOf(r) === `${GUEST_PAGE_PATH}invalid`,
    });
  });

  if (!data.publicLinkAllowed) {
    describe("[Guest-Link] Rooms get no guest link when the platform forbids it", () => {
      login(actors.teacher);
      const room = createPublicRoom(data);
      check(room, {
        "Room asked public should have no guest link": (r) =>
          r.guest_link === undefined,
      });
      check(regenerateGuestLink(room.id), {
        "Guest link regeneration should be forbidden": (r) => r.status === 403,
      });
    });
    return;
  }

  describe("[Guest-Link] The guest link of a room is only given to its managers", () => {
    login(actors.teacher);
    const room = createPublicRoom(data);
    const token = tokenOf(room.guest_link as string);
    check(findRoom(listRoomsOrFail(), room.id), {
      "Owner should get the guest link in the list": (r) =>
        r?.guest_link === room.guest_link && r?.guest_link_state === "next",
    });
    check(getRoom(room.id), {
      "Room details should not contain the guest token": (r) =>
        r.status === 200 && (r.body as string).indexOf(token) < 0,
    });
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, userShares(actors.student.id, rights.contrib));

    login(actors.student);
    const rooms = listRoomsOrFail();
    check(findRoom(rooms, room.id), {
      "Contributor should get the room without its guest link": (r) =>
        !!r && r.guest_link === undefined,
    });
    check(JSON.stringify(rooms), {
      "Room list of a contributor should not contain the guest token": (s) =>
        s.indexOf(token) < 0,
    });
  });

  describe("[Guest-Link] A valid link opens the guest page of the room", () => {
    login(actors.teacher);
    const room = createPublicRoom(data);
    const token = tokenOf(room.guest_link as string);
    const page = getGuestPage(token);
    check(page, {
      "Guest page of a valid link should answer": (r) => r.status === 200,
      "Guest page of a valid link should show the join form": (r) =>
        showsJoinForm(r),
      "Guest page of a valid link should not be cached, sent as referrer nor indexed":
        (r) => hasGuestHeaders(r),
    });
    check(getGuestPage(token, "invalid-name"), {
      "Guest page sent back with an invalid name should show the error": (r) =>
        r.status === 200 && showsInvalidNameError(r),
    });
    if (data.videoProvider) {
      check(page, {
        "Guest page should show the room name": (r) =>
          (r.body as string).indexOf(room.name) >= 0,
        "Guest page should tell the guest to wait for the session": (r) =>
          showsWaitingMessage(r),
      });
      check(getGuestStatus(token), {
        "Status of a link before its session should be waiting": (r) =>
          r.status === 200 &&
          parseJson<{ state: string }>(r)?.state === "waiting",
      });
      check(joinAsGuest(token, "Guest"), {
        "Guest joining before the session should be sent back to the page": (
          r,
        ) => r.status === 303 && locationOf(r) === `${GUEST_PAGE_PATH}${token}`,
      });
    } else {
      // Without BigBlueButton the module cannot tell whether the session runs.
      check(page, {
        "Guest page should say the service is unavailable without video provider":
          (r) => showsUnavailableError(r),
      });
      check(getGuestStatus(token), {
        "Status of a valid link should fail without video provider": (r) =>
          r.status === 500,
      });
      check(joinAsGuest(token, "Guest"), {
        "Guest joining without video provider should be sent back with an error":
          (r) =>
            r.status === 303 &&
            locationOf(r) === `${GUEST_PAGE_PATH}${token}?error=unavailable`,
      });
    }
  });

  describe("[Guest-Link] Regenerating the link replaces it", () => {
    login(actors.teacher);
    const room = createPublicRoom(data);
    const oldToken = tokenOf(room.guest_link as string);
    const res = regenerateGuestLink(room.id);
    const regenerated = parseJson<Room>(res);
    check(res, {
      "Owner should regenerate the guest link": (r) => r.status === 200,
      "Regenerated link should be a guest link": () =>
        !!regenerated?.guest_link &&
        GUEST_LINK_PATTERN.test(regenerated.guest_link),
      "Regenerated link should differ from the previous one": () =>
        regenerated?.guest_link !== room.guest_link,
      "Regenerated link should open the next session": () =>
        regenerated?.guest_link_state === "next",
      "Regeneration should not expose the raw guest token": (r) =>
        (r.body as string).indexOf("guest_token") < 0,
    });
    check(findRoom(listRoomsOrFail(), room.id), {
      "Room list should give the regenerated link": (r) =>
        !!r && r.guest_link === regenerated?.guest_link,
    });
    check(getGuestPage(oldToken), {
      "Previous link should show the expired page": (r) =>
        r.status === 200 && !showsJoinForm(r),
    });
    check(getGuestStatus(oldToken), {
      "Status of the previous link should be expired": (r) =>
        r.status === 200 &&
        parseJson<{ state: string }>(r)?.state === "expired",
    });
    check(getGuestPage(tokenOf(regenerated?.guest_link || "")), {
      "Regenerated link should show the join form": (r) =>
        r.status === 200 && showsJoinForm(r),
    });
  });

  describe("[Guest-Link] Only managers regenerate a link, of a room that has one", () => {
    login(actors.teacher);
    const room = createPublicRoom(data);
    const privateRoom = createRoomOrFail(
      { name: uniqueName("Private room"), structure: data.school.id },
      false,
    );
    check(regenerateGuestLink(privateRoom.id), {
      "Regenerating the link of a room without guest link should find nothing":
        (r) => r.status === 404,
    });

    login(actors.teacher2);
    check(regenerateGuestLink(room.id), {
      "User with no share should not regenerate the link": (r) =>
        r.status === 401,
    });
    login(actors.otherTeacher);
    check(regenerateGuestLink(room.id), {
      "User of another structure should not regenerate the link": (r) =>
        r.status === 401,
    });

    login(actors.teacher);
    check(findRoom(listRoomsOrFail(), room.id), {
      "Refused regenerations should leave the link unchanged": (r) =>
        r?.guest_link === room.guest_link,
    });
  });

  describe("[Guest-Link] Disabling the guest link expires it", () => {
    login(actors.teacher);
    const room = createPublicRoom(data);
    const token = tokenOf(room.guest_link as string);
    const payload: RoomPayload = { name: room.name, structure: data.school.id };
    check(updateRoom(room.id, payload, false), {
      "Owner should disable the guest link": (r) => r.status === 200,
    });
    check(getGuestPage(token), {
      "Disabled link should show the expired page": (r) =>
        r.status === 200 && !showsJoinForm(r),
    });
    check(getGuestStatus(token), {
      "Status of a disabled link should be expired": (r) =>
        r.status === 200 &&
        parseJson<{ state: string }>(r)?.state === "expired",
    });
    check(joinAsGuest(token, "Guest"), {
      "Guest on a disabled link should be sent back to the expired page": (r) =>
        r.status === 303 && locationOf(r) === `${GUEST_PAGE_PATH}${token}`,
    });
  });
}
