import {
  getHeaders,
  getRoleByName,
  Role,
} from "../node_modules/edifice-k6-commons/dist/index.js";
import { check, fail } from "k6";
import http from "k6/http";

const rootUrl = __ENV.ROOT_URL;
// Name of the module in the app registry (the "app-name" of its configuration).
const appName = __ENV.WEBCONF_APP_NAME || "Web-conference";

export const VIEW_WORKFLOW = "webconference.view";
export const CREATE_WORKFLOW = "webconference.create";
export const STREAM_WORKFLOW = "webconference.stream";

export const FULL_ROLE_NAME = "Webconference IT - All";
export const VIEW_ONLY_ROLE_NAME = "Webconference IT - View only";

type ApplicationActions = {
  name: string;
  // [action name, display name, type]
  actions: string[][];
};

/**
 * Gets a role holding the given workflows of the module, creating it when it does not exist yet.
 * Unlike createAndSetRole, it can give only some of the module's workflows.
 * @param roleName Name of the role
 * @param workflows Display names of the workflows of the role (e.g. webconference.create)
 * @returns The role
 */
export function getOrCreateRoleOrFail(
  roleName: string,
  workflows: string[],
): Role {
  const existing = getRoleByName(roleName);
  if (existing) {
    return existing;
  }
  const res = http.get(
    `${rootUrl}/appregistry/applications/actions?actionType=WORKFLOW`,
    { headers: getHeaders() },
  );
  check(res, {
    "Getting the workflow actions should be ok": (r) => r.status === 200,
  });
  const app = (JSON.parse(res.body as string) as ApplicationActions[]).filter(
    (application) => application.name === appName,
  )[0];
  if (!app) {
    fail(`Application ${appName} is not registered`);
  }
  const actions = app.actions
    .filter((action) => workflows.indexOf(action[1]) >= 0)
    .map((action) => action[0]);
  check(actions, {
    "Every requested workflow should exist": (a) =>
      a.length === workflows.length,
  });
  const headers = getHeaders();
  headers["content-type"] = "application/json";
  const created = http.post(
    `${rootUrl}/appregistry/role`,
    JSON.stringify({ role: roleName, actions }),
    { headers },
  );
  check(created, {
    "Creating a role should be ok": (r) => r.status === 201,
  });
  return getRoleByName(roleName);
}
