package fr.openent.webconference.tests;

import fr.openent.webConference.tiers.MeetingStatus;
import io.vertx.core.Future;
import io.vertx.core.http.HttpMethod;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.entcore.common.user.UserInfos;
import org.junit.Before;
import org.junit.Ignore;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.ArgumentCaptor;

import static fr.openent.webconference.tests.Stubs.left;
import static fr.openent.webconference.tests.Stubs.right;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Joining a room: its owner and the users it is shared with open the session, the others join it as attendees. */
@RunWith(VertxUnitRunner.class)
public class RoomControllerJoinTest extends RoomControllerTestBase {
    private static final String ERROR_PAGE = "/webconference/join/room-1/error/";
    private static final String WAITING_PAGE = "/webconference/join/room-1/waiting";
    private static final String ROOM_UUID = "0b3f6a52-7c1e-4d2a-9e8f-1a2b3c4d5e6f";

    private JsonObject room;

    @Before
    public void setUpRoom() {
        room = new JsonObject()
                .put("id", "room-1")
                .put("name", "Maths")
                .put("owner", OWNER)
                .put("structure", "structure-1")
                .put("moderator_pw", "mod-pw")
                .put("attendee_pw", "att-pw")
                .putNull("active_session");
        doAnswer(later(right(room))).when(roomService).get(eq("room-1"), any());
        doAnswer(later(right(new JsonArray().add(new JsonObject().put("member_id", "user-2")))))
                .when(roomService).getUsersShared(eq("room-1"), any());
        doAnswer(later(right(new JsonArray().add(new JsonObject().put("id", "user-2")))))
                .when(userService).getUsers(any(), any(), any());
        when(provider.getRedirectURL(anyString(), anyString(), anyString())).thenAnswer(invocation ->
                redirectUrl(invocation.getArgument(0), invocation.getArgument(2)));
        doAnswer(later(right("internal-1"))).when(provider)
                .create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyBoolean(), any(), any());
        doAnswer(later(right(new JsonObject()))).when(sessionService).create(anyString(), anyString(), anyString(), anyBoolean(), anyBoolean(), any());
        doAnswer(later(right(room))).when(roomService).update(eq("room-1"), any(), any());
        when(guestLinkService.bindToSession(anyString(), anyString())).thenReturn(Future.succeededFuture(true));
    }

    private static String redirectUrl(String sessionId, String password) {
        return PROVIDER_SOURCE + "/bigbluebutton/api/join?meetingID=" + sessionId + "&password=" + password;
    }

    private Future<ControllerServer.Reply> join(JsonObject session) {
        return call(controller::join).method(HttpMethod.POST).uri("/webconference/rooms/room-1/join").param("id", "room-1")
                .session(session).send();
    }

    // The address the join page opens: the meeting, or the waiting or error page of the join window.
    private static String joinUrl(ControllerServer.Reply reply) {
        return reply.json().getString("url");
    }

    private Future<ControllerServer.Reply> join() {
        return join(ownerSession());
    }

    private String createdSessionId() {
        ArgumentCaptor<String> sessionId = ArgumentCaptor.forClass(String.class);
        verify(provider).create(eq("Maths"), sessionId.capture(), eq("room-1"), eq("mod-pw"), eq("att-pw"), anyString(), anyString(),
                anyBoolean(), any(), any());
        return sessionId.getValue();
    }

    @Test
    public void linkToTheRoomOnlyLeadsToTheJoinPage(TestContext ctx) {
        call(controller::joinPage).param("id", ROOM_UUID).send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(302, reply.status());
            ctx.assertEquals("https://" + HOST + "/webconference/join/" + ROOM_UUID, reply.header("Location"));
            verify(roomService, never()).get(anyString(), any());
            verify(provider, never()).create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyString(),
                    anyBoolean(), any(), any());
        }));
    }

    @Test
    public void linkToSomethingElseThanARoomIsNotFound(TestContext ctx) {
        call(controller::joinPage).param("id", "..%2Frooms").send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(404, reply.status());
            ctx.assertNull(reply.header("Location"));
        }));
    }

    @Test
    public void ownerOpeningTheRoomStartsANewSession(TestContext ctx) {
        join().onComplete(ctx.asyncAssertSuccess(reply -> {
            String sessionId = createdSessionId();
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(redirectUrl(sessionId, "mod-pw"), joinUrl(reply));
            verify(provider).create(eq("Maths"), eq(sessionId), eq("room-1"), eq("mod-pw"), eq("att-pw"), eq(""), eq("fr"),
                    eq(false), isNull(), any());
            verify(sessionService).create(eq(sessionId), eq("room-1"), eq("internal-1"), eq(false), eq(false), any());
            verify(roomService).update(eq("room-1"), any(), any());
            ctx.assertEquals("User " + OWNER, room.getString("opener"));
            verify(guestLinkService, never()).bindToSession(anyString(), anyString());
            verify(eventStore).createAndStoreEvent(eq("ROOM_CREATION"), any(UserInfos.class));
            verify(eventStore).createAndStoreEvent(eq("ROOM_ACCESS"), any(UserInfos.class));
        }));
    }

    @Test
    public void roomWithAGuestLinkOpensWithAWaitingRoomAndBindsTheLink(TestContext ctx) {
        room.put("guest_link_enabled", true);

        join().onComplete(ctx.asyncAssertSuccess(reply -> {
            String sessionId = createdSessionId();
            ctx.assertEquals(200, reply.status());
            verify(provider).create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyString(),
                    eq(true), any(), any());
            verify(sessionService).create(eq(sessionId), anyString(), anyString(), eq(true), eq(false), any());
            verify(guestLinkService).bindToSession("room-1", sessionId);
        }));
    }

    @Test
    public void roomAllowingStreamingStreamsToItsKey(TestContext ctx) {
        room.put("allow_streaming", true).put("streaming_link", "rtmp://peertube.example.org/live").put("streaming_key", "key-1");

        join().onComplete(ctx.asyncAssertSuccess(reply -> {
            verify(provider).create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyString(),
                    anyBoolean(), eq("rtmp://peertube.example.org/live/key-1"), any());
            verify(sessionService).create(anyString(), anyString(), anyString(), anyBoolean(), eq(true), any());
        }));
    }

    @Test
    public void roomSavedWithAStreamThatIsNotAllowedStartsWithoutStreaming(TestContext ctx) {
        room.put("allow_streaming", true).put("streaming_link", "rtmp://evil.example/peertube").put("streaming_key", "key-1");

        join().onComplete(ctx.asyncAssertSuccess(reply -> {
            verify(provider).create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyString(),
                    anyBoolean(), isNull(), any());
            verify(sessionService).create(anyString(), anyString(), anyString(), anyBoolean(), eq(false), any());
        }));
    }

    @Test
    public void guestLinkBindingFailureStillLetsTheModeratorIn(TestContext ctx) {
        room.put("guest_link_enabled", true);
        when(guestLinkService.bindToSession(anyString(), anyString())).thenReturn(Future.failedFuture("database down"));

        join().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(200, reply.status())));
    }

    @Test
    public void roomWithoutStructureTakesTheOneOfItsOwner(TestContext ctx) {
        room.remove("structure");
        doAnswer(later(right(room.copy().put("structure", "structure-1"))))
                .when(roomService).setStructure(eq("room-1"), eq("structure-1"), any());

        join().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            verify(roomService).setStructure(eq("room-1"), eq("structure-1"), any());
        }));
    }

    @Test
    public void moderatorsJoinTheOpenSessionInsteadOfOpeningAnother(TestContext ctx) {
        room.put("active_session", "session-1");
        when(provider.getMeetingStatus("session-1")).thenReturn(Future.succeededFuture(MeetingStatus.NOT_RUNNING));

        join().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(redirectUrl("session-1", "mod-pw"), joinUrl(reply));
            verify(provider, never()).create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyString(),
                    anyBoolean(), any(), any());
        }));
    }

    @Test
    public void endedSessionIsReplacedByANewOne(TestContext ctx) {
        room.put("active_session", "session-1");
        when(provider.getMeetingStatus("session-1")).thenReturn(Future.succeededFuture(MeetingStatus.ENDED));

        join().onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(redirectUrl(createdSessionId(), "mod-pw"), joinUrl(reply))));
    }

    @Test
    public void moderatorIsNotLetInWhileBbbCannotTellTheSessionState(TestContext ctx) {
        room.put("active_session", "session-1");
        when(provider.getMeetingStatus("session-1")).thenReturn(Future.failedFuture("BBB down"));

        join().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void platformLimitSendsTheModeratorToTheErrorPage(TestContext ctx) {
        doAnswer(later(left("tooManySessionsPerStructure"))).when(provider)
                .create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyBoolean(), any(), any());

        join().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(ERROR_PAGE + "tooManySessionsPerStructure", joinUrl(reply));
            verify(sessionService, never()).create(anyString(), anyString(), anyString(), anyBoolean(), anyBoolean(), any());
        }));
    }

    @Test
    public void otherCreationFailureAnswersAnError(TestContext ctx) {
        doAnswer(later(left("connection refused"))).when(provider)
                .create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyBoolean(), any(), any());

        join().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void sessionThatCannotBeSavedIsNotOpened(TestContext ctx) {
        doAnswer(later(left("database down"))).when(sessionService).create(anyString(), anyString(), anyString(), anyBoolean(), anyBoolean(), any());

        join().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(500, reply.status());
            verify(roomService, never()).update(anyString(), any(), any());
        }));
    }

    @Test
    public void openerThatCannotBeSavedAnswersAnError(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).update(eq("room-1"), any(), any());

        join().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void userTheRoomIsSharedWithOpensItToo(TestContext ctx) {
        join(sessionOf("user-2")).onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(redirectUrl(createdSessionId(), "mod-pw"), joinUrl(reply))));
    }

    @Test
    public void attendeeIsSentToTheRunningSession(TestContext ctx) {
        room.put("active_session", "session-1");
        doAnswer(later(right(true))).when(provider).isMeetingRunning(eq("session-1"), any());
        doAnswer(later(right("Redirection found."))).when(provider).join(eq(redirectUrl("session-1", "att-pw")), any());

        join(sessionOf("user-3")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(redirectUrl("session-1", "att-pw"), joinUrl(reply));
            verify(provider).getRedirectURL("session-1", "User user-3", "att-pw");
        }));
    }

    @Test
    public void attendeeWaitsWhileNoSessionIsOpen(TestContext ctx) {
        join(sessionOf("user-3")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(WAITING_PAGE, joinUrl(reply));
            verify(provider, never()).create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), anyString(),
                    anyBoolean(), any(), any());
        }));
    }

    @Test
    public void attendeeWaitsWhenTheSessionStopped(TestContext ctx) {
        room.put("active_session", "session-1");
        doAnswer(later(right(false))).when(provider).isMeetingRunning(eq("session-1"), any());

        join(sessionOf("user-3")).onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(WAITING_PAGE, joinUrl(reply))));
    }

    @Test
    public void platformLimitSendsTheAttendeeToTheErrorPage(TestContext ctx) {
        room.put("active_session", "session-1");
        doAnswer(later(right(true))).when(provider).isMeetingRunning(eq("session-1"), any());
        doAnswer(later(left("tooManyUsers"))).when(provider).join(anyString(), any());

        join(sessionOf("user-3")).onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(ERROR_PAGE + "tooManyUsers", joinUrl(reply))));
    }

    @Test
    public void attendeeIsNotLetInWhileBbbCannotBeAsked(TestContext ctx) {
        room.put("active_session", "session-1");
        doAnswer(later(left("BBB down"))).when(provider).isMeetingRunning(eq("session-1"), any());

        join(sessionOf("user-3")).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void unknownRoomIsNotFound(TestContext ctx) {
        room.clear();

        join().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(404, reply.status())));
    }

    @Test
    public void roomLookupFailureAnswersAnError(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).get(eq("room-1"), any());

        join().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void roomWithoutVideoProviderAnswersAnError(TestContext ctx) {
        useNoVideoProvider();

        join().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void sharesLookupFailureAnswersAnError(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).getUsersShared(eq("room-1"), any());

        join().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Ignore("BUG: RoomController.join reads userEvent.right().getValue() without checking for a failure: when the "
            + "directory cannot list the shared users, a NullPointerException is thrown and the join request never gets an answer")
    @Test
    public void directoryFailureAnswersAnError(TestContext ctx) {
        doAnswer(later(left("directory down"))).when(userService).getUsers(any(), any(), any());

        join().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void waitingUsersAreToldTheRoomIsClosedWhileItHasNoSession(TestContext ctx) {
        call(controller::joinStatus).param("id", "room-1").session(sessionOf("user-3")).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(new JsonObject().put("opened", false), reply.json());
                    verify(provider, never()).isMeetingRunning(anyString(), any());
                }));
    }

    @Test
    public void waitingUsersAreToldWhetherTheSessionRuns(TestContext ctx) {
        room.put("active_session", "session-1");
        doAnswer(later(right(true))).when(provider).isMeetingRunning(eq("session-1"), any());

        call(controller::joinStatus).param("id", "room-1").session(sessionOf("user-3")).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(new JsonObject().put("opened", true), reply.json())));
    }

    @Test
    public void joinStatusAnswersAnErrorWhenBbbCannotBeAsked(TestContext ctx) {
        room.put("active_session", "session-1");
        doAnswer(later(left("BBB down"))).when(provider).isMeetingRunning(eq("session-1"), any());

        call(controller::joinStatus).param("id", "room-1").send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void joinStatusAnswersAnErrorWithoutVideoProvider(TestContext ctx) {
        room.put("active_session", "session-1");
        useNoVideoProvider();

        call(controller::joinStatus).param("id", "room-1").send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void joinStatusOfAnUnknownRoomIsNotFound(TestContext ctx) {
        room.clear();

        call(controller::joinStatus).param("id", "room-1").send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(404, reply.status())));
    }

    @Test
    public void joinStatusAnswersAnErrorWhenTheRoomCannotBeRead(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).get(eq("room-1"), any());

        call(controller::joinStatus).param("id", "room-1").send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void joinStatusNeedsASession(TestContext ctx) {
        call(controller::joinStatus).param("id", "room-1").session(null).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(401, reply.status())));
    }

    @Test
    public void ownerSeesTheOpenRoomsOfTheRoomStructure(TestContext ctx) {
        JsonArray openRooms = new JsonArray().add(new JsonObject().put("id", "user-7").put("displayName", "Paul").put("roomName", "SVT"));
        doAnswer(later(right(openRooms))).when(structureService).retrieveActiveUsers(eq("structure-1"), any());

        call(controller::listStructureOpenedRooms).param("id", "room-1").send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(openRooms, reply.jsonArray())));
    }

    @Test
    public void memberOfTheRoomStructureSeesItsOpenRooms(TestContext ctx) {
        doAnswer(later(right(new JsonArray()))).when(structureService).retrieveActiveUsers(eq("structure-1"), any());

        call(controller::listStructureOpenedRooms).param("id", "room-1").session(sessionOf("user-5", "structure-1")).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(200, reply.status())));
    }

    @Test
    public void userOutsideTheRoomStructureCannotSeeWhoOpenedRooms(TestContext ctx) {
        call(controller::listStructureOpenedRooms).param("id", "room-1").session(sessionOf("user-5", "structure-9")).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(403, reply.status());
                    verify(structureService, never()).retrieveActiveUsers(anyString(), any());
                }));
    }

    @Test
    public void roomWithoutStructureHasNoOpenRoomsToShow(TestContext ctx) {
        room.putNull("structure");

        call(controller::listStructureOpenedRooms).param("id", "room-1").send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(new JsonArray(), reply.jsonArray());
                    verify(structureService, never()).retrieveActiveUsers(anyString(), any());
                }));
    }

    @Test
    public void openRoomsOfAnUnknownRoomAreNotFound(TestContext ctx) {
        room.clear();

        call(controller::listStructureOpenedRooms).param("id", "room-1").send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(404, reply.status())));
    }

    @Test
    public void openRoomsNeedASession(TestContext ctx) {
        call(controller::listStructureOpenedRooms).param("id", "room-1").session(null).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(401, reply.status())));
    }
}
