import http, { RefinedResponse } from "k6/http";
import { webconfUrl } from "./_room-utils.ts";
import { anonymousParams } from "./_webconference-utils.ts";

export const GUEST_PAGE_PATH = "/webconference/pub/";

/** Guests have no account: every guest request is sent without session. */
export function getGuestPage(
  token: string,
  error?: string,
): RefinedResponse<any> {
  const query = error ? `?error=${error}` : "";
  return http.get(`${webconfUrl}/pub/${token}${query}`, anonymousParams());
}

export function getGuestStatus(token: string): RefinedResponse<any> {
  return http.get(`${webconfUrl}/pub/${token}/status`, anonymousParams());
}

export function joinAsGuest(
  token: string,
  name?: string,
): RefinedResponse<any> {
  const form: Record<string, string> = {};
  if (name !== undefined) {
    form.name = name;
  }
  return http.post(`${webconfUrl}/pub/${token}/join`, form, anonymousParams());
}

export function tokenOf(guestLink: string): string {
  return guestLink.substring(guestLink.lastIndexOf("/") + 1);
}

/** A token with the format of the guest links (43 base64url characters) that opens no room. */
export function unknownToken(): string {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let token = "";
  for (let i = 0; i < 43; i++) {
    token += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return token;
}

export function locationOf(res: RefinedResponse<any>): string {
  return (res.headers["Location"] || "") as string;
}

// The guest page (view/guest.html) is drawn by React from the data the server writes on its root.
function pageData(res: RefinedResponse<any>, name: string): boolean {
  return (res.body as string).indexOf(`data-${name}="true"`) >= 0;
}

export function showsJoinForm(res: RefinedResponse<any>): boolean {
  return (
    (res.body as string).indexOf('id="guest-root"') >= 0 &&
    !pageData(res, "expired")
  );
}

export function showsUnavailableError(res: RefinedResponse<any>): boolean {
  return pageData(res, "error-unavailable");
}

export function showsInvalidNameError(res: RefinedResponse<any>): boolean {
  return pageData(res, "error-invalid-name");
}

export function showsWaitingMessage(res: RefinedResponse<any>): boolean {
  return pageData(res, "waiting");
}

/** Guest responses must not be cached, sent as referrer nor indexed. */
export function hasGuestHeaders(res: RefinedResponse<any>): boolean {
  return (
    res.headers["Cache-Control"] === "no-store" &&
    res.headers["Referrer-Policy"] === "no-referrer" &&
    res.headers["X-Robots-Tag"] === "noindex"
  );
}
