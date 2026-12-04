import { getHeaders } from "../node_modules/edifice-k6-commons/dist/index.js";
import { check } from "k6";
import http, { RefinedResponse } from "k6/http";
import { parseJson, webconfUrl } from "./_room-utils.ts";

export type ModuleConfig = {
  "allow-public-link"?: boolean | string;
  bigbluebutton?: unknown;
  share?: { overrideDefaultActions?: string[] };
  [key: string]: unknown;
};

/** Request parameters of a visitor with no session (a fresh cookie jar holds no session cookie). */
export function anonymousParams() {
  return { jar: new http.CookieJar(), redirects: 0 };
}

/**
 * Without a session, the platform either refuses the request or redirects the visitor to the login page.
 */
export function isRefusedWithoutSession(res: RefinedResponse<any>): boolean {
  const location = (res.headers["Location"] || "") as string;
  return (
    res.status === 401 ||
    (res.status === 302 && location.indexOf("/auth/login") >= 0)
  );
}

export function getHomePage(): RefinedResponse<any> {
  return http.get(webconfUrl, { headers: getHeaders() });
}

export function getAllowsPublic(): RefinedResponse<any> {
  return http.get(`${webconfUrl}/allowsPublic`, { headers: getHeaders() });
}

/** Reads a configuration flag like the module does, with Java's Boolean.parseBoolean. */
export function parseJavaBoolean(value: unknown): boolean {
  return String(value).toLowerCase() === "true";
}

export function isPublicLinkAllowed(): boolean {
  const res = getAllowsPublic();
  check(res, {
    "Getting the public link flag should be ok": (r) => r.status === 200,
  });
  const flag = parseJson<{ allow_public_link?: unknown }>(res);
  return parseJavaBoolean(flag?.allow_public_link);
}

export function getModuleConfig(): RefinedResponse<any> {
  return http.get(`${webconfUrl}/config`, { headers: getHeaders() });
}

/** Must be called by a super administrator (ADMC). */
export function getModuleConfigOrFail(): ModuleConfig {
  const res = getModuleConfig();
  check(res, {
    "Getting the module configuration should be ok": (r) => r.status === 200,
  });
  return parseJson<ModuleConfig>(res) || {};
}

/**
 * The module reads one BigBlueButton server per scope from an array, or a single default server from an object.
 * Must be called by a super administrator (ADMC).
 */
export function hasVideoProvider(): boolean {
  const bbb = getModuleConfigOrFail().bigbluebutton;
  if (Array.isArray(bbb)) {
    return bbb.length > 0;
  }
  return !!bbb && typeof bbb === "object";
}

export function getShareConfig(): RefinedResponse<any> {
  return http.get(`${webconfUrl}/config/share`, { headers: getHeaders() });
}

export function getStructuresUAI(): RefinedResponse<any> {
  return http.get(`${webconfUrl}/synchro/structures`, {
    headers: getHeaders(),
  });
}

export function getJoinWaitingPage(roomId: string): RefinedResponse<any> {
  return http.get(`${webconfUrl}/join/${roomId}/waiting`, {
    headers: getHeaders(),
  });
}

export function getJoinErrorPage(
  roomId: string,
  code: string,
): RefinedResponse<any> {
  return http.get(`${webconfUrl}/join/${roomId}/error/${code}`, {
    headers: getHeaders(),
  });
}

/** BigBlueButton posts its events as a form: event=<JSON array>&timestamp=<ms>. */
export function postWebhook(body: string): RefinedResponse<any> {
  return http.post(`${webconfUrl}/webhook`, body, {
    ...anonymousParams(),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
}

export function meetingEndedEvent(meetingId: string): string {
  const event = [
    {
      data: {
        id: "meeting-ended",
        attributes: { meeting: { "external-meeting-id": meetingId } },
      },
    },
  ];
  return `event=${encodeURIComponent(JSON.stringify(event))}&timestamp=${Date.now()}`;
}
