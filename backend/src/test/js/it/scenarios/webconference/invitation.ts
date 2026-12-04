import { describe } from "https://jslib.k6.io/k6chaijs/4.3.4.0/index.js";
import { check, sleep } from "k6";
import {
  Actors,
  InitData,
  initSchools,
  login,
  pickActors,
} from "../../../utils/_init-utils.ts";
import {
  createRoomOrFail,
  Room,
  sendInvitation,
  uniqueName,
} from "../../../utils/_room-utils.ts";
import {
  getRoomShareRightsOrFail,
  shareRoomOrFail,
  userShares,
} from "../../../utils/_share-utils.ts";
import { getInboxMessages } from "../../../utils/_conversation-utils.ts";

const maxDuration = __ENV.MAX_DURATION || "5m";
const schoolName = __ENV.DATA_SCHOOL_NAME || "Webconference invitation";
const gracefulStop = parseInt(__ENV.GRACEFUL_STOP || "2s");

export const options = {
  setupTimeout: "1h",
  thresholds: {
    checks: ["rate == 1.00"],
  },
  scenarios: {
    testInvitation: {
      executor: "per-vu-iterations",
      exec: "testInvitation",
      vus: 1,
      maxDuration: maxDuration,
      gracefulStop,
    },
  },
};

export function setup(): InitData {
  const holder: { data?: InitData } = {};
  describe("[Invitation-Init] Initialize data", () => {
    holder.data = initSchools(schoolName);
  });
  return holder.data as InitData;
}

function invitationOf(room: Room, subject: string, invitees: string[]) {
  return {
    link: room.link,
    subject,
    body: `<p>Join the room: <a href="${room.link}">${room.name}</a></p>`,
    invitees,
  };
}

/** The conversation module may store the message a little after answering. */
function inboxContains(text: string): boolean {
  for (let i = 0; i < 5; i++) {
    const res = getInboxMessages();
    if (res.status === 200 && (res.body as string).indexOf(text) >= 0) {
      return true;
    }
    sleep(1);
  }
  return false;
}

export function testInvitation(data: InitData) {
  const actors: Actors = pickActors(data);

  describe("[Invitation] The owner invites users of the school by message", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Invitation room"),
      structure: data.school.id,
    });
    const subject = uniqueName("Invitation");
    check(
      sendInvitation(
        room.id,
        invitationOf(room, subject, [actors.student.id, actors.relative.id]),
      ),
      {
        "Owner should send an invitation": (r) => r.status === 200,
      },
    );

    login(actors.student);
    check(inboxContains(subject), {
      "Invited student should receive the invitation": (received) => received,
    });
    login(actors.relative);
    check(inboxContains(subject), {
      "Invited relative should receive the invitation": (received) => received,
    });
    login(actors.student2);
    check(getInboxMessages(), {
      "User who was not invited should not receive the invitation": (r) =>
        r.status === 200 && (r.body as string).indexOf(subject) < 0,
    });
  });

  describe("[Invitation] Scripts are removed from the invitation", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Invitation room"),
      structure: data.school.id,
    });
    const subject = uniqueName("Safe invitation");
    check(
      sendInvitation(
        room.id,
        invitationOf(room, `<script>alert(1)</script>${subject}`, [
          actors.student.id,
        ]),
      ),
      {
        "Invitation with a script should be sent": (r) => r.status === 200,
      },
    );

    login(actors.student);
    check(inboxContains(subject), {
      "Invitation with a script should be received": (received) => received,
    });
    check(getInboxMessages(), {
      "Received invitation should not contain the script": (r) =>
        (r.body as string).indexOf("alert(1)") < 0,
    });
  });

  describe("[Invitation] Invitations without invitees are refused", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Invitation room"),
      structure: data.school.id,
    });
    check(sendInvitation(room.id, { subject: "No invitee", body: "Body" }), {
      "Invitation without invitees should be refused": (r) => r.status === 400,
    });
    check(sendInvitation(room.id, invitationOf(room, "Empty", [])), {
      "Invitation with an empty list of invitees should be refused": (r) =>
        r.status === 400,
    });
    check(sendInvitation(room.id, "not json"), {
      "Invitation that is not JSON should be refused": (r) => r.status === 400,
    });
  });

  describe("[Invitation] Only the managers of a room send invitations", () => {
    login(actors.teacher);
    const room = createRoomOrFail({
      name: uniqueName("Invitation room"),
      structure: data.school.id,
    });
    const rights = getRoomShareRightsOrFail(room.id);
    shareRoomOrFail(room.id, userShares(actors.teacher2.id, rights.manager));
    // The setup only opens the communication from the teachers: the manager must be a teacher to reach the invitee.
    const subject = uniqueName("Invitation from a manager");
    const invitation = invitationOf(room, subject, [actors.student.id]);

    login(actors.student2);
    check(sendInvitation(room.id, invitation), {
      "Student of the same school without share should not send invitations": (
        r,
      ) => r.status === 401,
    });
    login(actors.otherTeacher);
    check(sendInvitation(room.id, invitation), {
      "Teacher of another structure should not send invitations": (r) =>
        r.status === 401,
    });
    login(actors.teacher2);
    check(sendInvitation(room.id, invitation), {
      "Manager should send invitations": (r) => r.status === 200,
    });

    login(actors.student);
    check(inboxContains(subject), {
      "User invited by a manager should receive the invitation": (received) =>
        received,
    });
  });
}
