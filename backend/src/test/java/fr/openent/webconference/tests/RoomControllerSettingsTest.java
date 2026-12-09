package fr.openent.webconference.tests;

import io.vertx.core.Future;
import io.vertx.core.http.HttpMethod;
import io.vertx.core.http.HttpServerRequest;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.entcore.common.user.UserInfos;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.ArgumentCaptor;

import java.util.Arrays;

import static fr.openent.webconference.tests.Stubs.left;
import static fr.openent.webconference.tests.Stubs.right;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Reading, creating, editing and deleting a room, and its guest link. */
@RunWith(VertxUnitRunner.class)
public class RoomControllerSettingsTest extends RoomControllerTestBase {
    private SchemaValidatorStub validator;

    @Before
    public void setUpValidator() {
        validator = SchemaValidatorStub.acceptingAll(vertx);
        // An update reads the room first, to keep the structure a manager of another structure cannot pick.
        doAnswer(later(right(new JsonObject().put("id", "room-1").put("structure", "structure-1"))))
                .when(roomService).get(eq("room-1"), any());
    }

    @After
    public void restoreValidator() {
        validator.restore();
    }

    private Future<ControllerServer.Reply> create(String isPublic, JsonObject room) {
        return call(controller::create).method(HttpMethod.POST).uri("/webconference/rooms/" + isPublic)
                .param("isPublic", isPublic).json(room).send();
    }

    private Future<ControllerServer.Reply> update(String isPublic, JsonObject room) {
        return call(controller::update).method(HttpMethod.PUT).uri("/webconference/rooms/room-1/" + isPublic)
                .param("id", "room-1").param("isPublic", isPublic).json(room).send();
    }

    private Future<ControllerServer.Reply> regenerate() {
        return call(controller::regenerateGuestLink).method(HttpMethod.POST).uri("/webconference/rooms/room-1/guest-link")
                .param("id", "room-1").send();
    }

    private void roomIsCreatedAs(JsonObject created) {
        doAnswer(later(right(created))).when(roomService).create(anyString(), any(), any(), anyBoolean(), any());
    }

    private void settingsAreSavedAs(JsonObject saved) {
        doAnswer(later(right(saved))).when(roomService).updateSettings(eq("room-1"), any(), any());
    }

    private static JsonObject savedRoom() {
        return new JsonObject().put("id", "room-1").put("name", "Maths").put("guest_link_enabled", false);
    }

    @Test
    public void roomIsGivenWithoutItsSecrets(TestContext ctx) {
        doAnswer(later(right(new JsonObject().put("id", "room-1").put("name", "Maths")
                .put("guest_token", "token-1").put("guest_session", "session-1").put("streaming_key", "key-1")
                .put("moderator_pw", "mod-pw").put("attendee_pw", "att-pw"))))
                .when(roomService).get(eq("room-1"), any());

        call(controller::get).param("id", "room-1").send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(new JsonObject().put("id", "room-1").put("name", "Maths"), reply.json());
        }));
    }

    @Test
    public void roomLookupFailureIsReported(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).get(eq("room-1"), any());

        call(controller::get).param("id", "room-1").send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            ctx.assertEquals("database down", reply.json().getString("error"));
        }));
    }

    @Test
    public void regeneratedGuestLinkIsGivenAsAFullLink(TestContext ctx) {
        when(guestLinkService.regenerate("room-1")).thenReturn(Future.succeededFuture(
                new JsonObject().put("id", "room-1").put("guest_token", "token-2").put("guest_session", "session-1")));

        regenerate().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(new JsonObject().put("id", "room-1")
                    .put("guest_link", "https://" + HOST + "/webconference/pub/token-2")
                    .put("guest_link_state", "current"), reply.json());
        }));
    }

    @Test
    public void guestLinkCannotBeRegeneratedWhenThePlatformForbidsIt(TestContext ctx) {
        usePlatformWithoutPublicLinks();

        regenerate().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(403, reply.status());
            verify(guestLinkService, never()).regenerate(anyString());
        }));
    }

    @Test
    public void guestLinkCannotBeRegeneratedWithoutTheGuestLinkRight(TestContext ctx) {
        call(controller::regenerateGuestLink).method(HttpMethod.POST).uri("/webconference/rooms/room-1/guest-link")
                .param("id", "room-1").session(ownerSessionWithoutGuestLinkRight()).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(403, reply.status());
                    verify(guestLinkService, never()).regenerate(anyString());
                }));
    }

    @Test
    public void roomWithoutGuestLinkHasNoLinkToRegenerate(TestContext ctx) {
        when(guestLinkService.regenerate("room-1")).thenReturn(Future.succeededFuture(null));

        regenerate().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(404, reply.status())));
    }

    @Test
    public void regenerationFailureAnswersAnError(TestContext ctx) {
        when(guestLinkService.regenerate("room-1")).thenReturn(Future.failedFuture("database down"));

        regenerate().onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void createdPublicRoomComesWithItsGuestLink(TestContext ctx) {
        roomIsCreatedAs(new JsonObject().put("id", "room-1").put("name", "Maths").put("guest_token", "token-1").putNull("guest_session"));

        create("true", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(new JsonObject().put("id", "room-1").put("name", "Maths")
                    .put("guest_link", "https://" + HOST + "/webconference/pub/token-1")
                    .put("guest_link_state", "next"), reply.json());
            ArgumentCaptor<UserInfos> creator = ArgumentCaptor.forClass(UserInfos.class);
            verify(roomService).create(anyString(), argThat(room -> "Maths".equals(room.getString("name"))), creator.capture(), eq(true), any());
            ctx.assertEquals(OWNER, creator.getValue().getUserId());
            verify(eventStore).createAndStoreEvent(eq("CREATE"), any(HttpServerRequest.class), eq(new JsonObject().put("resource-type", "room")));
        }));
    }

    @Test
    public void roomIsNotMadePublicWhenThePlatformForbidsIt(TestContext ctx) {
        usePlatformWithoutPublicLinks();
        roomIsCreatedAs(new JsonObject().put("id", "room-1").put("name", "Maths"));

        create("true", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            verify(roomService).create(anyString(), any(), any(), eq(false), any());
        }));
    }

    @Test
    public void roomIsNotMadePublicWithoutTheGuestLinkRight(TestContext ctx) {
        roomIsCreatedAs(new JsonObject().put("id", "room-1").put("name", "Maths"));

        call(controller::create).method(HttpMethod.POST).uri("/webconference/rooms/true").param("isPublic", "true")
                .json(new JsonObject().put("name", "Maths")).session(ownerSessionWithoutGuestLinkRight()).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(200, reply.status());
                    verify(roomService).create(anyString(), any(), any(), eq(false), any());
                }));
    }

    @Test
    public void roomLinkIsBuiltFromTheReferer(TestContext ctx) {
        roomIsCreatedAs(new JsonObject().put("id", "room-1"));

        call(controller::create).method(HttpMethod.POST).param("isPublic", "false")
                .header("Referer", "https://" + HOST + "/webconference").json(new JsonObject().put("name", "Maths"))
                .send().onComplete(ctx.asyncAssertSuccess(reply ->
                        verify(roomService).create(eq("https://" + HOST + "/webconference"), any(), any(), eq(false), any())));
    }

    @Test
    public void roomLinkWithoutRefererKeepsTheSchemeOfThePlatform(TestContext ctx) {
        roomIsCreatedAs(new JsonObject().put("id", "room-1"));

        create("false", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply ->
                verify(roomService).create(eq("https://" + HOST + "/webconference"), any(), any(), eq(false), any())));
    }

    @Test
    public void roomWithoutNameIsRefused(TestContext ctx) {
        create("false", new JsonObject().put("name", "")).compose(empty -> {
            ctx.assertEquals(400, empty.status());
            return create("false", new JsonObject().put("name", "   "));
        }).onComplete(ctx.asyncAssertSuccess(blank -> {
            ctx.assertEquals(400, blank.status());
            verify(roomService, never()).create(anyString(), any(), any(), anyBoolean(), any());
        }));
    }

    @Test
    public void roomIsCreatedWithItsNameTrimmed(TestContext ctx) {
        roomIsCreatedAs(new JsonObject().put("id", "room-1").put("name", "Maths"));

        create("false", new JsonObject().put("name", "  Maths  ")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            verify(roomService).create(anyString(), argThat(room -> "Maths".equals(room.getString("name"))), any(), eq(false), any());
        }));
    }

    @Test
    public void creationFailureIsReported(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).create(anyString(), any(), any(), anyBoolean(), any());

        create("false", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            verify(eventStore, never()).createAndStoreEvent(anyString(), any(HttpServerRequest.class), any(JsonObject.class));
        }));
    }

    @Test
    public void enablingTheGuestLinkGivesTheLinkForTheNextSession(TestContext ctx) {
        settingsAreSavedAs(savedRoom());
        when(guestLinkService.setEnabled("room-1", true)).thenReturn(Future.succeededFuture(new JsonObject()
                .put("id", "room-1").put("guest_link_enabled", true).put("guest_token", "token-1")
                .putNull("guest_session").putNull("active_session")));

        update("true", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            JsonObject room = reply.json();
            ctx.assertTrue(room.getBoolean("guest_link_enabled"));
            ctx.assertEquals("https://" + HOST + "/webconference/pub/token-1", room.getString("guest_link"));
            ctx.assertEquals("next", room.getString("guest_link_state"));
            ctx.assertFalse(room.containsKey("guest_token"));
            verify(guestLinkService, never()).bindToRunningSession(any(), any());
        }));
    }

    @Test
    public void enablingTheGuestLinkDuringASessionOpensItForThatSession(TestContext ctx) {
        settingsAreSavedAs(savedRoom());
        JsonObject link = new JsonObject().put("id", "room-1").put("guest_link_enabled", true).put("guest_token", "token-1")
                .putNull("guest_session").put("active_session", "session-1");
        when(guestLinkService.setEnabled("room-1", true)).thenReturn(Future.succeededFuture(link));
        when(guestLinkService.bindToRunningSession(link, provider)).thenReturn(Future.succeededFuture(true));

        update("true", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals("current", reply.json().getString("guest_link_state"))));
    }

    @Test
    public void guestLinkIsKeptForTheNextSessionWhenItCannotBeBound(TestContext ctx) {
        settingsAreSavedAs(savedRoom());
        JsonObject link = new JsonObject().put("id", "room-1").put("guest_link_enabled", true).put("guest_token", "token-1")
                .putNull("guest_session").put("active_session", "session-1");
        when(guestLinkService.setEnabled("room-1", true)).thenReturn(Future.succeededFuture(link));
        when(guestLinkService.bindToRunningSession(link, provider)).thenReturn(Future.failedFuture("BBB down"));

        update("true", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals("next", reply.json().getString("guest_link_state"));
        }));
    }

    @Test
    public void disablingTheGuestLinkRemovesIt(TestContext ctx) {
        settingsAreSavedAs(savedRoom());
        when(guestLinkService.setEnabled("room-1", false)).thenReturn(Future.succeededFuture(new JsonObject()
                .put("id", "room-1").put("guest_link_enabled", false).putNull("guest_token").putNull("guest_session")
                .put("active_session", "session-1")));
        when(guestLinkService.bindToRunningSession(any(), any())).thenReturn(Future.succeededFuture(false));

        update("false", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertFalse(reply.json().getBoolean("guest_link_enabled"));
            ctx.assertFalse(reply.json().containsKey("guest_link"));
        }));
    }

    @Test
    public void guestLinkIsLeftAsItIsWhenThePlatformForbidsIt(TestContext ctx) {
        usePlatformWithoutPublicLinks();
        settingsAreSavedAs(savedRoom().put("guest_link_enabled", true).put("guest_token", "token-1").putNull("guest_session"));

        update("false", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertFalse(reply.json().containsKey("guest_token"));
            ctx.assertFalse(reply.json().containsKey("guest_link"));
            verify(guestLinkService, never()).setEnabled(anyString(), anyBoolean());
        }));
    }

    // A manager without the right still edits the room: its guest link stays as it is, and still shows.
    @Test
    public void guestLinkIsLeftAsItIsWithoutTheGuestLinkRight(TestContext ctx) {
        settingsAreSavedAs(savedRoom().put("guest_link_enabled", true).put("guest_token", "token-1").putNull("guest_session"));

        call(controller::update).method(HttpMethod.PUT).uri("/webconference/rooms/room-1/false")
                .param("id", "room-1").param("isPublic", "false").json(new JsonObject().put("name", "Maths"))
                .session(ownerSessionWithoutGuestLinkRight()).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(200, reply.status());
                    ctx.assertEquals("https://" + HOST + "/webconference/pub/token-1", reply.json().getString("guest_link"));
                    verify(guestLinkService, never()).setEnabled(anyString(), anyBoolean());
                }));
    }

    @Test
    public void roomCannotBeUpdatedWithoutName(TestContext ctx) {
        settingsAreSavedAs(savedRoom());

        update("false", new JsonObject().put("name", "")).compose(empty -> {
            ctx.assertEquals(400, empty.status());
            return update("false", new JsonObject().put("name", "   "));
        }).compose(blank -> {
            ctx.assertEquals(400, blank.status());
            return update("false", new JsonObject());
        }).onComplete(ctx.asyncAssertSuccess(missing -> {
            ctx.assertEquals(400, missing.status());
            verify(roomService, never()).updateSettings(anyString(), any(), any());
        }));
    }

    @Test
    public void roomIsRenamedWithItsNameTrimmed(TestContext ctx) {
        usePlatformWithoutPublicLinks();
        settingsAreSavedAs(savedRoom());

        update("false", new JsonObject().put("name", "  Maths  ")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            verify(roomService).updateSettings(eq("room-1"), argThat(room -> "Maths".equals(room.getString("name"))), any());
        }));
    }

    @Test
    public void settingsFailureIsReported(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).updateSettings(eq("room-1"), any(), any());

        update("true", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            verify(guestLinkService, never()).setEnabled(anyString(), anyBoolean());
        }));
    }

    @Test
    public void guestLinkFailureIsReported(TestContext ctx) {
        settingsAreSavedAs(savedRoom());
        when(guestLinkService.setEnabled("room-1", true)).thenReturn(Future.failedFuture("database down"));

        update("true", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            ctx.assertEquals("database down", reply.json().getString("error"));
        }));
    }

    @Test
    public void deletionAnswersWhatTheServiceSays(TestContext ctx) {
        doAnswer(later(right(new JsonObject()))).when(roomService).delete(eq("room-1"), any());

        call(controller::delete).method(HttpMethod.DELETE).param("id", "room-1").send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            verify(roomService).delete(eq("room-1"), any());
        }));
    }

    @Test
    public void rightsOfTheUserAndOfHisGroupsAreListed(TestContext ctx) {
        JsonArray rights = new JsonArray().add(new JsonObject().put("resource_id", "room-1").put("action", "manager"));
        doAnswer(later(right(rights))).when(roomService).getAllMyRoomRights(eq(Arrays.asList(OWNER, "group-1")), any());

        call(controller::getAllMyRoomRights).send().onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(rights, reply.jsonArray())));
    }

    @Test
    public void rightsAreNotListedWithoutSession(TestContext ctx) {
        call(controller::getAllMyRoomRights).session(null).send().onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(401, reply.status())));
    }

    @Test
    public void roomIsCreatedInAStructureOfItsOwner(TestContext ctx) {
        roomIsCreatedAs(savedRoom());

        create("false", new JsonObject().put("name", "Maths").put("structure", "structure-1"))
                .onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(200, reply.status())));
    }

    @Test
    public void roomCannotBeCreatedInAStructureOfSomeoneElse(TestContext ctx) {
        create("false", new JsonObject().put("name", "Maths").put("structure", "structure-2"))
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(400, reply.status());
                    verify(roomService, never()).create(anyString(), any(), any(), anyBoolean(), any());
                }));
    }

    @Test
    public void roomCannotStreamToAPlatformThatIsNotAllowed(TestContext ctx) {
        JsonObject room = new JsonObject().put("name", "Maths").put("structure", "structure-1")
                .put("allow_streaming", true).put("streaming_link", "rtmp://stream.example.com/live");

        create("false", room).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            verify(roomService, never()).create(anyString(), any(), any(), anyBoolean(), any());
        }));
    }

    @Test
    public void roomSavedWithAnOlderStreamCanStillBeRenamed(TestContext ctx) {
        usePlatformWithoutPublicLinks();
        settingsAreSavedAs(savedRoom());
        JsonObject saved = new JsonObject().put("id", "room-1").put("structure", "structure-1")
                .put("allow_streaming", true).put("streaming_link", "rtmp://stream.example.com/live").put("streaming_key", "old key");
        doAnswer(later(right(saved))).when(roomService).get(eq("room-1"), any());

        update("false", saved.copy().put("name", "Renamed")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            verify(roomService).updateSettings(eq("room-1"), any(), any());
        }));
    }

    @Test
    public void managerOfAnotherStructureKeepsTheStructureOfTheRoom(TestContext ctx) {
        usePlatformWithoutPublicLinks();
        settingsAreSavedAs(savedRoom());

        call(controller::update).method(HttpMethod.PUT).uri("/webconference/rooms/room-1/false")
                .param("id", "room-1").param("isPublic", "false").session(sessionOf("manager-1", "structure-9"))
                .json(new JsonObject().put("name", "Maths").put("structure", "structure-1")).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(200, reply.status());
                    verify(roomService).updateSettings(eq("room-1"), any(), any());
                }));
    }

    @Test
    public void roomCannotBeMovedToAStructureOfSomeoneElse(TestContext ctx) {
        settingsAreSavedAs(savedRoom());

        update("true", new JsonObject().put("name", "Maths").put("structure", "structure-2"))
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(400, reply.status());
                    verify(roomService, never()).updateSettings(anyString(), any(), any());
                }));
    }

    @Test
    public void roomThatCannotBeReadIsNotUpdated(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).get(eq("room-1"), any());

        update("true", new JsonObject().put("name", "Maths")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            verify(roomService, never()).updateSettings(anyString(), any(), any());
        }));
    }
}
