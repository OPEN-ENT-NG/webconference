package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.controller.StreamController;
import fr.openent.webConference.service.RoomService;
import fr.openent.webConference.tiers.RoomProvider;
import io.vertx.core.Future;
import io.vertx.core.Vertx;
import io.vertx.core.eventbus.EventBus;
import io.vertx.core.http.HttpMethod;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.entcore.common.events.EventStore;
import org.entcore.common.user.UserInfos;
import org.junit.After;
import org.junit.Before;
import org.junit.Ignore;
import org.junit.Test;
import org.junit.runner.RunWith;

import static fr.openent.webconference.tests.Stubs.callbackLater;
import static fr.openent.webconference.tests.Stubs.left;
import static fr.openent.webconference.tests.Stubs.right;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/** POST /stream/create/:id gives what the stream page needs to know about the open session. */
@RunWith(VertxUnitRunner.class)
public class StreamControllerTest {
    private Vertx vertx;
    private ControllerServer server;
    private StreamController controller;
    private RoomService roomService;
    private EventStore eventStore;
    private RoomProvider provider;
    private ProviderPoolStub pool;
    private SqlStub sql;
    private long accessibleRooms;
    private JsonObject room;

    @Before
    public void setUp(TestContext ctx) {
        vertx = Vertx.vertx();
        accessibleRooms = 1;
        sql = SqlStub.answering(vertx, statement -> SqlStub.count(accessibleRooms));
        roomService = mock(RoomService.class);
        eventStore = mock(EventStore.class);
        provider = mock(RoomProvider.class);
        controller = new StreamController(mock(EventBus.class), eventStore);
        Fields.set(controller, "roomService", roomService);
        pool = ProviderPoolStub.withDefault(provider);
        room = new JsonObject().put("id", "room-1").put("active_session", "session-1");
        doAnswer(callbackLater(vertx, right(room))).when(roomService).get(eq("room-1"), any());
        ControllerServer.start(vertx).onComplete(ctx.asyncAssertSuccess(started -> server = started));
    }

    @After
    public void tearDown(TestContext ctx) {
        pool.restore();
        sql.restore();
        vertx.close(ctx.asyncAssertSuccess());
    }

    private Future<ControllerServer.Reply> createStreaming() {
        return server.call(controller::createStreaming).method(HttpMethod.POST).param("id", "room-1")
                .session(Stubs.session("user-1", new JsonArray(), new JsonArray(),
                        WebConference.STREAMING_WORKFLOW, WebConference.CREATE_WORKFLOW)).send();
    }

    @Test
    public void streamOfARoomTheUserCannotReachIsRefused(TestContext ctx) {
        accessibleRooms = 0;

        createStreaming().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(401, reply.status());
            verify(roomService, never()).get(anyString(), any());
            verify(provider, never()).getMeetingInfo(anyString(), any());
        }));
    }

    @Test
    public void roomAccessIsCheckedAsForItsMeetingInfo(TestContext ctx) {
        room.putNull("active_session");

        createStreaming().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(204, reply.status());
            JsonArray values = sql.statements().get(0).getJsonArray("values");
            ctx.assertTrue(values.contains("fr-openent-webConference-controller-RoomController|getMeetingInfo"));
            ctx.assertTrue(values.contains("user-1"));
        }));
    }

    @Test
    public void streamPageGetsTheMeetingInfo(TestContext ctx) {
        JsonObject info = new JsonObject().put("running", "true").put("participantCount", "3").put("moderatorCount", "1");
        doAnswer(callbackLater(vertx, right(info))).when(provider).getMeetingInfo(eq("session-1"), any());

        createStreaming().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(info, reply.json());
            verify(eventStore).createAndStoreEvent(eq("STREAM_CREATION"), any(UserInfos.class));
        }));
    }

    @Test
    public void meetingInfoFailureAnswersAnError(TestContext ctx) {
        doAnswer(callbackLater(vertx, left("BBB down"))).when(provider).getMeetingInfo(eq("session-1"), any());

        createStreaming().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void roomWithoutSessionHasNoStream(TestContext ctx) {
        room.putNull("active_session");

        createStreaming().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(204, reply.status());
            verify(provider, never()).getMeetingInfo(anyString(), any());
        }));
    }

    @Test
    public void unknownRoomIsNotFound(TestContext ctx) {
        room.clear();

        createStreaming().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(404, reply.status())));
    }

    @Test
    public void streamCannotBeCreatedWithoutVideoProvider(TestContext ctx) {
        pool.restore();
        pool = ProviderPoolStub.empty();

        createStreaming().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void requestWithoutSessionIsRefused(TestContext ctx) {
        server.call(controller::createStreaming).method(HttpMethod.POST).param("id", "room-1").session(null).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(401, reply.status());
                    verify(roomService, never()).get(anyString(), any());
                }));
    }

    @Test
    public void roomLookupFailureAnswersAnError(TestContext ctx) {
        doAnswer(callbackLater(vertx, left("database down"))).when(roomService).get(eq("room-1"), any());

        createStreaming().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }
}
