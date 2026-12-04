import {
  addCommRuleToGroup,
  authenticateWeb,
  getParentRole,
  getRandomUserWithProfile,
  getRolesOfStructure,
  getStudentRole,
  getTeacherRole,
  getUsersOfSchool,
  initStructure,
  linkRoleToUsers,
  Role,
  Structure,
  UserInfo,
} from "../node_modules/edifice-k6-commons/dist/index.js";
import {
  CREATE_WORKFLOW,
  FULL_ROLE_NAME,
  getOrCreateRoleOrFail,
  STREAM_WORKFLOW,
  VIEW_ONLY_ROLE_NAME,
  VIEW_WORKFLOW,
} from "./_role-utils.ts";
import {
  hasVideoProvider,
  isPublicLinkAllowed,
} from "./_webconference-utils.ts";

export type InitData = {
  school: Structure;
  otherSchool: Structure;
  /** Id of the profile group of the school's students. */
  studentGroupId: string;
  /** True when the platform lets rooms have a guest link ("allow-public-link"). */
  publicLinkAllowed: boolean;
  /** True when a BigBlueButton server is configured: sessions can then really start. */
  videoProvider: boolean;
};

/**
 * Users of a scenario:
 * - teacher, teacher2, student, student2: users of the school with every workflow of the module;
 * - relative: user of the school who may only open the module (no room creation);
 * - otherTeacher: user of another structure with every workflow, who gets no share;
 * - otherRelative: user of another structure with no workflow of the module.
 */
export type Actors = {
  teacher: UserInfo;
  teacher2: UserInfo;
  student: UserInfo;
  student2: UserInfo;
  relative: UserInfo;
  otherTeacher: UserInfo;
  otherRelative: UserInfo;
};

export function adminLogin() {
  authenticateWeb(__ENV.ADMC_LOGIN, __ENV.ADMC_PASSWORD);
}

/**
 * Creates (or reuses) the two structures of a scenario and gives the module's roles to their users.
 * @param schoolName Prefix of the structures' names, distinctive for each scenario
 */
export function initSchools(schoolName: string): InitData {
  adminLogin();
  const school = initStructure(`${schoolName} - School`);
  const otherSchool = initStructure(`${schoolName} - Other school`);
  adminLogin();
  const fullRole = getOrCreateRoleOrFail(FULL_ROLE_NAME, [
    VIEW_WORKFLOW,
    CREATE_WORKFLOW,
    STREAM_WORKFLOW,
  ]);
  const viewRole = getOrCreateRoleOrFail(VIEW_ONLY_ROLE_NAME, [VIEW_WORKFLOW]);
  const studentGroupId = setUpStructure(school, fullRole, viewRole);
  setUpStructure(otherSchool, fullRole, null);
  return {
    school,
    otherSchool,
    studentGroupId,
    publicLinkAllowed: isPublicLinkAllowed(),
    videoProvider: hasVideoProvider(),
  };
}

/** @returns The id of the profile group of the structure's students */
function setUpStructure(
  structure: Structure,
  fullRole: Role,
  relativeRole: Role | null,
): string {
  const teachers = getTeacherRole(structure);
  const students = getStudentRole(structure);
  linkRoleToUsers(structure, fullRole, [teachers.name, students.name]);
  if (relativeRole) {
    linkRoleToUsers(structure, relativeRole, [getParentRole(structure).name]);
  }
  // Teachers share rooms and send invitations: they must see the other users of their school.
  for (const group of getRolesOfStructure(structure.id)) {
    if (group.id !== teachers.id) {
      addCommRuleToGroup(group.id, [teachers.id]);
    }
  }
  return students.id;
}

/** Picks the users of a scenario step. Leaves the ADMC logged in. */
export function pickActors(data: InitData): Actors {
  adminLogin();
  const schoolUsers = getUsersOfSchool(data.school);
  const otherUsers = getUsersOfSchool(data.otherSchool);
  const teacher = getRandomUserWithProfile(schoolUsers, "Teacher");
  const student = getRandomUserWithProfile(schoolUsers, "Student");
  return {
    teacher,
    teacher2: getRandomUserWithProfile(schoolUsers, "Teacher", [teacher]),
    student,
    student2: getRandomUserWithProfile(schoolUsers, "Student", [student]),
    relative: getRandomUserWithProfile(schoolUsers, "Relative"),
    otherTeacher: getRandomUserWithProfile(otherUsers, "Teacher"),
    otherRelative: getRandomUserWithProfile(otherUsers, "Relative"),
  };
}

export function login(user: UserInfo) {
  authenticateWeb(user.login);
}
