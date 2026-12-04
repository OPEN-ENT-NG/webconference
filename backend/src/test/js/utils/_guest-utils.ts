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

// Markers of the server-rendered guest page (view/guest.html).
export function showsJoinForm(res: RefinedResponse<any>): boolean {
  return (res.body as string).indexOf('id="guest-form"') >= 0;
}

export function showsUnavailableError(res: RefinedResponse<any>): boolean {
  return (res.body as string).indexOf('class="guest-error" role="alert"') >= 0;
}

export function showsInvalidNameError(res: RefinedResponse<any>): boolean {
  return (res.body as string).indexOf('id="guest-name-error"') >= 0;
}

export function showsWaitingMessage(res: RefinedResponse<any>): boolean {
  const body = res.body as string;
  const start = body.indexOf('id="guest-waiting"');
  return (
    start >= 0 &&
    body.substring(start, body.indexOf(">", start)).indexOf("hidden") < 0
  );
}

/** Guest responses must not be cached, sent as referrer nor indexed. */
export function hasGuestHeaders(res: RefinedResponse<any>): boolean {
  return (
    res.headers["Cache-Control"] === "no-store" &&
    res.headers["Referrer-Policy"] === "no-referrer" &&
    res.headers["X-Robots-Tag"] === "noindex"
  );
}
