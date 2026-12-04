import { describe } from "https://jslib.k6.io/k6chaijs/4.3.4.0/index.js";
import { check } from "k6";
import http, { RefinedResponse } from "k6/http";
import {
  Actors,
  adminLogin,
  InitData,
  initSchools,
  login,
  pickActors,
} from "../../../utils/_init-utils.ts";
import {
  createRoomOrFail,
  parseJson,
  uniqueName,
  unknownRoomId,
  webconfUrl,
} from "../../../utils/_room-utils.ts";
import {
  anonymousParams,
  getAllowsPublic,
  getHomePage,
  getJoinErrorPage,
  getJoinWaitingPage,
  getModuleConfig,
  getShareConfig,
  getStructuresUAI,
  isRefusedWithoutSession,
  meetingEndedEvent,
  ModuleConfig,
  parseJavaBoolean,
  postWebhook,
} from "../../../utils/_webconference-utils.ts";

const maxDuration = __ENV.MAX_DURATION || "5m";
const schoolName = __ENV.DATA_SCHOOL_NAME || "Webconference module routes";
const gracefulStop = parseInt(__ENV.GRACEFUL_STOP || "2s");

const MASKED_SECRET = "**********";

export const options = {
  setupTimeout: "1h",
  thresholds: {
    checks: ["rate == 1.00"],
  },
  scenarios: {
    testModuleRoutes: {
      executor: "per-vu-iterations",
      exec: "testModuleRoutes",
      vus: 1,
      maxDuration: maxDuration,
      gracefulStop,
    },
  },
};

export function setup(): InitData {
  const holder: { data?: InitData } = {};
  describe("[Module-Routes-Init] Initialize data", () => {
    holder.data = initSchools(schoolName);
  });
  return holder.data as InitData;
}

function isHtml(r: RefinedResponse<any>): boolean {
  return (
    ((r.headers["Content-Type"] || "") as string).indexOf("text/html") >= 0
  );
}

function secretsOf(bbb: unknown): unknown[] {
  const servers = Array.isArray(bbb) ? bbb : bbb ? [bbb] : [];
  return servers
    .map((server) => (server as { secret?: unknown }).secret)
    .filter(
      (secret) => secret !== undefined && secret !== null && secret !== "",
    );
}

export function testModuleRoutes(data: InitData) {
  const actors: Actors = pickActors(data);

  describe("[Module-Routes] The module page needs the view workflow", () => {
    login(actors.teacher);
    check(getHomePage(), {
      "Teacher should open the module page": (r) =>
        r.status === 200 && isHtml(r),
    });
    login(actors.otherRelative);
    check(getHomePage(), {
      "User without the view workflow should not open the module page": (r) =>
        r.status === 401,
    });
  });

  describe("[Module-Routes] The join pages are open to every user of the platform", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Room with join pages"),
      structure: data.school.id,
    });
    login(actors.otherRelative);
    check(getJoinWaitingPage(room.id), {
      "Waiting page should open without the module workflows": (r) =>
        r.status === 200 && isHtml(r),
    });
    check(getJoinErrorPage(room.id, "tooManyUsers"), {
      "Join error page should open without the module workflows": (r) =>
        r.status === 200 && isHtml(r),
    });
  });

  describe("[Module-Routes] The configuration is only given to super administrators", () => {
    adminLogin();
    const res = getModuleConfig();
    const config = parseJson<ModuleConfig>(res);
    const secrets = secretsOf(config?.bigbluebutton);
    check(res, {
      "Super administrator should read the module configuration": (r) =>
        r.status === 200 && !!config,
      "Module configuration should hide the BigBlueButton secrets": () =>
        !!config && secrets.every((secret) => secret === MASKED_SECRET),
    });
    // The check above passes when it finds no secret: with a server configured, there must be one to mask.
    if (data.videoProvider) {
      check(secrets, {
        "Module configuration should give the secret of the BigBlueButton server masked":
          (found) =>
            found.length > 0 &&
            found.every((secret) => secret === MASKED_SECRET),
      });
    }

    login(actors.teacher);
    check(getModuleConfig(), {
      "Teacher should not read the module configuration": (r) =>
        r.status === 401,
    });
    const shareRes = getShareConfig();
    if (config && config.share) {
      check(shareRes, {
        "Share configuration should be the one of the module": (r) =>
          r.status === 200 &&
          JSON.stringify(parseJson(r)) === JSON.stringify(config.share),
      });
    } else {
      check(shareRes, {
        "Share configuration should not be found when the module has none": (
          r,
        ) => r.status === 404,
      });
    }
    check(getAllowsPublic(), {
      "Public link flag should match the module configuration": (r) => {
        const flag = parseJson<{ allow_public_link?: unknown }>(r);
        return (
          r.status === 200 &&
          flag?.allow_public_link !== undefined &&
          parseJavaBoolean(flag.allow_public_link) === data.publicLinkAllowed
        );
      },
    });
  });

  describe("[Module-Routes] The structures synchronization lists UAIs", () => {
    login(actors.teacher);
    const res = getStructuresUAI();
    const uais = parseJson<unknown[]>(res);
    check(res, {
      "Structures synchronization should answer": (r) => r.status === 200,
      "Structures synchronization should give a list of UAIs": () =>
        Array.isArray(uais) &&
        uais.every((uai) => typeof uai === "string" && uai.length > 0),
    });
  });

  describe("[Module-Routes] Routes of the users are refused without session", () => {
    const roomId = unknownRoomId();
    const routes: Array<[string, () => RefinedResponse<any>]> = [
      ["module page", () => http.get(webconfUrl, anonymousParams())],
      ["room list", () => http.get(`${webconfUrl}/rooms`, anonymousParams())],
      [
        "room creation",
        () =>
          http.post(
            `${webconfUrl}/rooms/false`,
            JSON.stringify({ name: "Anonymous", structure: data.school.id }),
            anonymousParams(),
          ),
      ],
      [
        "stream creation",
        () =>
          http.post(
            `${webconfUrl}/stream/create/${roomId}`,
            "{}",
            anonymousParams(),
          ),
      ],
      [
        "room rights",
        () => http.get(`${webconfUrl}/rooms/rights/all`, anonymousParams()),
      ],
      [
        "room link",
        () => http.get(`${webconfUrl}/rooms/${roomId}/join`, anonymousParams()),
      ],
      [
        "room join",
        () =>
          http.post(
            `${webconfUrl}/rooms/${roomId}/join`,
            "{}",
            anonymousParams(),
          ),
      ],
      [
        "join page",
        () => http.get(`${webconfUrl}/join/${roomId}`, anonymousParams()),
      ],
      [
        "join status",
        () =>
          http.get(
            `${webconfUrl}/rooms/${roomId}/join/status`,
            anonymousParams(),
          ),
      ],
      [
        "waiting page",
        () =>
          http.get(`${webconfUrl}/join/${roomId}/waiting`, anonymousParams()),
      ],
      [
        "public link flag",
        () => http.get(`${webconfUrl}/allowsPublic`, anonymousParams()),
      ],
      [
        "module configuration",
        () => http.get(`${webconfUrl}/config`, anonymousParams()),
      ],
      [
        "structures synchronization",
        () => http.get(`${webconfUrl}/synchro/structures`, anonymousParams()),
      ],
    ];
    for (const [route, call] of routes) {
      check(call(), {
        [`Visitor without session should not reach the ${route}`]: (r) =>
          isRefusedWithoutSession(r),
      });
    }
  });

  // The webhook answers before reading the event: these checks prove the answer, not what it does with the event.
  describe("[Module-Routes] The BigBlueButton webhook answers 204 to any call", () => {
    check(postWebhook("not an event"), {
      "Webhook should answer 204 to an unreadable event": (r) =>
        r.status === 204,
    });
    check(postWebhook(meetingEndedEvent(unknownRoomId())), {
      "Webhook should answer 204 to the end of an unknown meeting": (r) =>
        r.status === 204,
    });
    check(postWebhook(meetingEndedEvent("not-a-session-of-the-module")), {
      "Webhook should ignore the end of a meeting the module did not name": (
        r,
      ) => r.status === 204,
    });
    check(http.get(`${webconfUrl}/Webhook`, anonymousParams()), {
      "Webhook check route should answer without content": (r) =>
        r.status === 204,
    });
  });
}
