package fr.openent.webconference.tests;

import io.vertx.core.Future;
import io.vertx.core.Handler;
import io.vertx.core.http.HttpServerRequest;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.ArgumentCaptor;

import static fr.openent.webconference.tests.Stubs.left;
import static fr.openent.webconference.tests.Stubs.right;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** The routes acting on the open session of a room: ending it, asking about it, streaming it. */
@RunWith(VertxUnitRunner.class)
public class RoomControllerSessionTest extends RoomControllerTestBase {
    private JsonObject room;

    @Before
    public void setUpRoom() {
        room = new JsonObject()
                .put("id", "room-1")
                .put("owner", OWNER)
                .put("moderator_pw", "mod-pw")
                .put("active_session", "session-1")
                .put("opener", "User " + OWNER);
        doAnswer(later(right(room))).when(roomService).get(eq("room-1"), any());
        doAnswer(later(right(true))).when(provider).end(eq("session-1"), eq("mod-pw"), any());
        doAnswer(later(right(new JsonObject()))).when(sessionService).end(eq("session-1"), any());
        doAnswer(later(right(room))).when(roomService).update(eq("room-1"), any(), any());
        when(sessionService.setStreaming(anyString(), anyBoolean())).thenReturn(Future.succeededFuture());
    }

    private Future<ControllerServer.Reply> send(Handler<HttpServerRequest> route) {
        return call(route).param("id", "room-1").send();
    }

    @Test
    public void endingTheSessionClosesItOnBbbThenInTheRoom(TestContext ctx) {
        send(controller::end).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(204, reply.status());
            verify(sessionService).end(eq("session-1"), any());
            ArgumentCaptor<JsonObject> saved = ArgumentCaptor.forClass(JsonObject.class);
            verify(roomService).update(eq("room-1"), saved.capture(), any());
            ctx.assertFalse(saved.getValue().containsKey("opener"));
        }));
    }

    @Test
    public void sessionRefusedByBbbIsLeftOpen(TestContext ctx) {
        doAnswer(later(left("BBB down"))).when(provider).end(eq("session-1"), eq("mod-pw"), any());

        send(controller::end).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(500, reply.status());
            verify(sessionService, never()).end(anyString(), any());
        }));
    }

    @Test
    public void sessionNotRecordedAsEndedKeepsItsOpener(TestContext ctx) {
        doAnswer(later(left("database down"))).when(sessionService).end(eq("session-1"), any());

        send(controller::end).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(500, reply.status());
            verify(roomService, never()).update(anyString(), any(), any());
        }));
    }

    @Test
    public void openerThatCannotBeClearedAnswersAnError(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).update(eq("room-1"), any(), any());

        send(controller::end).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void roomWithoutSessionHasNothingToEnd(TestContext ctx) {
        room.putNull("active_session");

        send(controller::end).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(204, reply.status());
            verify(provider, never()).end(anyString(), anyString(), any());
        }));
    }

    @Test
    public void unknownRoomHasNoSessionToEnd(TestContext ctx) {
        room.clear();

        send(controller::end).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(404, reply.status())));
    }

    @Test
    public void sessionCannotBeEndedWithoutVideoProvider(TestContext ctx) {
        useNoVideoProvider();

        send(controller::end).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void sessionCannotBeEndedWhenTheRoomCannotBeRead(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).get(eq("room-1"), any());

        send(controller::end).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void runningStateComesFromBbb(TestContext ctx) {
        doAnswer(later(right(true))).when(provider).isMeetingRunning(eq("session-1"), any());

        send(controller::isMeetingRunning).onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(new JsonObject().put("running", true), reply.json())));
    }

    @Test
    public void runningStateAnswersAnErrorWhenBbbCannotTell(TestContext ctx) {
        doAnswer(later(left("BBB down"))).when(provider).isMeetingRunning(eq("session-1"), any());

        send(controller::isMeetingRunning).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void roomWithoutSessionIsNotAskedAbout(TestContext ctx) {
        room.putNull("active_session");

        send(controller::isMeetingRunning).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(204, reply.status());
            verify(provider, never()).isMeetingRunning(anyString(), any());
        }));
    }

    @Test
    public void runningStateOfAnUnknownRoomIsNotFound(TestContext ctx) {
        room.clear();

        send(controller::isMeetingRunning).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(404, reply.status())));
    }

    @Test
    public void meetingInfoComesFromBbb(TestContext ctx) {
        JsonObject info = new JsonObject().put("running", "true").put("participantCount", "12").put("moderatorCount", "2");
        doAnswer(later(right(info))).when(provider).getMeetingInfo(eq("session-1"), any());

        send(controller::getMeetingInfo).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(info, reply.json())));
    }

    @Test
    public void meetingInfoAnswersAnErrorWhenBbbCannotTell(TestContext ctx) {
        doAnswer(later(left("BBB down"))).when(provider).getMeetingInfo(eq("session-1"), any());

        send(controller::getMeetingInfo).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void meetingInfoOfARoomWithoutSessionIsEmpty(TestContext ctx) {
        room.putNull("active_session");

        send(controller::getMeetingInfo).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(204, reply.status())));
    }

    @Test
    public void startedStreamIsRecordedOnTheSession(TestContext ctx) {
        doAnswer(later(right(true))).when(provider).startStreaming(eq("session-1"), any());

        send(controller::startStream).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(new JsonObject(), reply.json());
            verify(sessionService).setStreaming("session-1", true);
        }));
    }

    @Test
    public void streamStartedOnBbbIsReportedEvenIfNotRecorded(TestContext ctx) {
        doAnswer(later(right(true))).when(provider).startStreaming(eq("session-1"), any());
        when(sessionService.setStreaming("session-1", true)).thenReturn(Future.failedFuture("database down"));

        send(controller::startStream).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(200, reply.status())));
    }

    @Test
    public void streamRefusedByBbbIsNotRecorded(TestContext ctx) {
        doAnswer(later(left("BBB down"))).when(provider).startStreaming(eq("session-1"), any());

        send(controller::startStream).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(500, reply.status());
            verify(sessionService, never()).setStreaming(anyString(), anyBoolean());
        }));
    }

    @Test
    public void streamCannotStartWithoutSession(TestContext ctx) {
        room.putNull("active_session");

        send(controller::startStream).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(204, reply.status());
            verify(provider, never()).startStreaming(anyString(), any());
        }));
    }

    @Test
    public void streamCannotStartWhenTheRoomCannotBeRead(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).get(eq("room-1"), any());

        send(controller::startStream).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void streamCannotStartWithoutVideoProvider(TestContext ctx) {
        useNoVideoProvider();

        send(controller::startStream).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void stoppedStreamIsRecordedOnTheSession(TestContext ctx) {
        doAnswer(later(right(true))).when(provider).stopStreaming(eq("session-1"), any());

        send(controller::stopStream).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(new JsonObject(), reply.json());
            verify(sessionService).setStreaming("session-1", false);
        }));
    }

    @Test
    public void streamThatBbbCannotStopIsNotRecorded(TestContext ctx) {
        doAnswer(later(left("BBB down"))).when(provider).stopStreaming(eq("session-1"), any());

        send(controller::stopStream).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(500, reply.status());
            verify(sessionService, never()).setStreaming(anyString(), anyBoolean());
        }));
    }

    @Test
    public void streamCannotStopWithoutSession(TestContext ctx) {
        room.putNull("active_session");

        send(controller::stopStream).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(204, reply.status())));
    }
}
