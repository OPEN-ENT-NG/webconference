import { getHeaders } from "../node_modules/edifice-k6-commons/dist/index.js";
import http, { RefinedResponse } from "k6/http";

const rootUrl = __ENV.ROOT_URL;

/** Latest messages of the inbox of the connected user. */
export function getInboxMessages(): RefinedResponse<any> {
  return http.get(
    `${rootUrl}/conversation/api/folders/inbox/messages?page=0&page_size=50`,
    { headers: getHeaders() },
  );
}
