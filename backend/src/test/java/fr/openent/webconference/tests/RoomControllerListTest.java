package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import io.vertx.core.Future;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static fr.openent.webconference.tests.Stubs.left;
import static fr.openent.webconference.tests.Stubs.right;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyZeroInteractions;
import static org.mockito.Mockito.when;

/** GET /rooms: the rooms of the user, their session refreshed from BBB, the manager fields only for managers. */
@RunWith(VertxUnitRunner.class)
public class RoomControllerListTest extends RoomControllerTestBase {
    private JsonObject ownedRoom;
    private JsonObject contributedRoom;
    private JsonObject managedRoom;

    @Before
    public void setUpRooms() {
        ownedRoom = new JsonObject().put("id", "room-1").put("owner_id", OWNER).put("active_session", "session-1")
                .put("streaming_active", true).put("guest_link_enabled", true).put("streaming_key", "key-1");
        contributedRoom = new JsonObject().put("id", "room-2").put("owner_id", "other").put("guest_link_enabled", true)
                .put("streaming_key", "key-2");
        managedRoom = new JsonObject().put("id", "room-3").put("owner_id", "other").put("guest_link_enabled", true)
                .put("streaming_key", "key-3");
        roomsAre(ownedRoom, contributedRoom, managedRoom);
        doAnswer(later(right(new JsonArray()
                .add(new JsonObject().put("resource_id", "room-2").put("action", WebConference.CONTRIB_SHARING_BEHAVIOUR))
                .add(new JsonObject().put("resource_id", "room-3").put("action", WebConference.MANAGER_SHARING_BEHAVIOUR)))))
                .when(roomService).getAllMyRoomRights(eq(Arrays.asList(OWNER, "group-1")), any());
        sessionIsRunning(true);
        Map<String, JsonObject> storedLinks = new HashMap<>();
        storedLinks.put("room-1", new JsonObject().put("id", "room-1").put("guest_token", "token-1").putNull("guest_session"));
        storedLinks.put("room-2", new JsonObject().put("id", "room-2").put("guest_token", "token-2").putNull("guest_session"));
        storedLinks.put("room-3", new JsonObject().put("id", "room-3").put("guest_token", "token-3").put("guest_session", "session-3"));
        when(guestLinkService.findLinks(any())).thenAnswer(invocation -> {
            Map<String, JsonObject> found = new HashMap<>();
            for (String id : invocation.<List<String>>getArgument(0)) {
                if (storedLinks.containsKey(id)) {
                    found.put(id, storedLinks.get(id));
                }
            }
            return Future.succeededFuture(found);
        });
        when(guestLinkService.renewIfEnded(anyString(), anyString(), any())).thenReturn(Future.succeededFuture());
    }

    private void roomsAre(JsonObject... rooms) {
        doAnswer(later(right(new JsonArray(Arrays.asList((Object[]) rooms)))))
                .when(roomService).list(eq(Arrays.asList(OWNER, "group-1")), any(), any());
    }

    private void sessionIsRunning(boolean running) {
        doAnswer(later(right(running))).when(provider).isMeetingRunning(eq("session-1"), any());
    }

    private Future<ControllerServer.Reply> list() {
        return call(controller::list).uri("/webconference/rooms").send();
    }

    private static JsonObject room(JsonArray rooms, String id) {
        for (int i = 0; i < rooms.size(); i++) {
            if (id.equals(rooms.getJsonObject(i).getString("id"))) {
                return rooms.getJsonObject(i);
            }
        }
        throw new AssertionError("No room " + id + " in " + rooms.encode());
    }

    @Test
    public void managersGetTheStreamingKeyAndTheGuestLink(TestContext ctx) {
        list().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            JsonArray rooms = reply.jsonArray();
            JsonObject owned = room(rooms, "room-1");
            ctx.assertEquals("key-1", owned.getString("streaming_key"));
            ctx.assertEquals("https://" + HOST + "/webconference/pub/token-1", owned.getString("guest_link"));
            ctx.assertEquals("next", owned.getString("guest_link_state"));
            ctx.assertEquals("session-1", owned.getString("active_session"));
            JsonObject managed = room(rooms, "room-3");
            ctx.assertEquals("key-3", managed.getString("streaming_key"));
            ctx.assertEquals("current", managed.getString("guest_link_state"));
        }));
    }

    @Test
    public void contributorsGetNeitherTheStreamingKeyNorTheGuestLink(TestContext ctx) {
        list().onComplete(ctx.asyncAssertSuccess(reply -> {
            JsonObject contributed = room(reply.jsonArray(), "room-2");
            ctx.assertFalse(contributed.containsKey("streaming_key"));
            ctx.assertFalse(contributed.containsKey("guest_link"));
            verify(guestLinkService).findLinks(Arrays.asList("room-1", "room-3"));
        }));
    }

    @Test
    public void sessionEndedOnBbbIsClearedAndItsGuestLinkRenewed(TestContext ctx) {
        sessionIsRunning(false);

        list().onComplete(ctx.asyncAssertSuccess(reply -> {
            JsonObject owned = room(reply.jsonArray(), "room-1");
            ctx.assertFalse(owned.containsKey("active_session"));
            ctx.assertFalse(owned.getBoolean("streaming_active"));
            verify(guestLinkService).renewIfEnded("room-1", "session-1", provider);
        }));
    }

    @Test
    public void endedSessionOfARoomWithoutGuestLinkHasNoLinkToRenew(TestContext ctx) {
        ownedRoom.put("guest_link_enabled", false);
        sessionIsRunning(false);

        list().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertFalse(room(reply.jsonArray(), "room-1").containsKey("active_session"));
            verify(guestLinkService, never()).renewIfEnded(anyString(), anyString(), any());
        }));
    }

    @Test
    public void failedRenewalDoesNotBreakTheList(TestContext ctx) {
        sessionIsRunning(false);
        when(guestLinkService.renewIfEnded(anyString(), anyString(), any())).thenReturn(Future.failedFuture("database down"));

        list().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(200, reply.status())));
    }

    @Test
    public void roomsKeepTheirStoredSessionWhenBbbCannotAnswer(TestContext ctx) {
        doAnswer(later(left("BBB down"))).when(provider).isMeetingRunning(eq("session-1"), any());

        list().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals("session-1", room(reply.jsonArray(), "room-1").getString("active_session"));
        }));
    }

    @Test
    public void roomsKeepTheirStoredSessionWithoutVideoProvider(TestContext ctx) {
        useNoVideoProvider();

        list().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals("session-1", room(reply.jsonArray(), "room-1").getString("active_session"));
        }));
    }

    @Test
    public void roomsWithoutSessionAreNotCheckedWithBbb(TestContext ctx) {
        ownedRoom.remove("active_session");

        list().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(3, reply.jsonArray().size());
            verify(provider, never()).isMeetingRunning(anyString(), any());
        }));
    }

    @Test
    public void guestLinksAreNotGivenWhenThePlatformForbidsThem(TestContext ctx) {
        usePlatformWithoutPublicLinks();

        list().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertFalse(room(reply.jsonArray(), "room-1").containsKey("guest_link"));
            ctx.assertEquals("key-1", room(reply.jsonArray(), "room-1").getString("streaming_key"));
            verify(guestLinkService).findLinks(Collections.emptyList());
        }));
    }

    @Test
    public void listFailureAnswersAnError(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).list(any(), any(), any());

        list().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(500, reply.status());
            verifyZeroInteractions(provider);
        }));
    }

    @Test
    public void rightsFailureAnswersAnError(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).getAllMyRoomRights(any(), any());

        list().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void guestLinkLookupFailureAnswersAnError(TestContext ctx) {
        doReturn(Future.failedFuture("database down")).when(guestLinkService).findLinks(any());

        list().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void userWithoutSessionIsUnauthorized(TestContext ctx) {
        call(controller::list).session(null).send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(401, reply.status());
            verify(roomService, never()).list(any(), any(), any());
        }));
    }
}
