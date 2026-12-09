package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import io.vertx.core.AsyncResult;
import io.vertx.core.Future;
import io.vertx.core.Handler;
import io.vertx.core.eventbus.Message;
import io.vertx.core.http.HttpMethod;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.entcore.common.share.ShareService;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.ArgumentCaptor;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Supplier;

import static fr.openent.webconference.tests.Stubs.left;
import static fr.openent.webconference.tests.Stubs.right;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Inviting users to a room by mail, and sharing it. */
@RunWith(VertxUnitRunner.class)
public class RoomControllerSharingTest extends RoomControllerTestBase {
    private static final String CONVERSATION = "org.entcore.conversation";

    private final List<JsonObject> sentMails = new CopyOnWriteArrayList<>();
    private volatile Supplier<AsyncResult<Message<JsonObject>>> conversationAnswer;
    private ShareService shareService;
    private SchemaValidatorStub validator;
    private JsonObject room;

    @Before
    public void setUpCollaborators() {
        conversationAnswer = () -> Future.succeededFuture(message(new JsonObject().put("status", "ok")));
        doAnswer(invocation -> {
            sentMails.add(invocation.getArgument(1));
            Handler<AsyncResult<Message<JsonObject>>> replyHandler = invocation.getArgument(2);
            AsyncResult<Message<JsonObject>> answer = conversationAnswer.get();
            vertx.runOnContext(next -> replyHandler.handle(answer));
            return eventBus;
        }).when(eventBus).request(eq(CONVERSATION), any(), any(Handler.class));
        when(userService.filterVisibles(anyString(), any())).thenAnswer(invocation ->
                Future.succeededFuture(new HashSet<>(invocation.<Collection<String>>getArgument(1))));

        validator = SchemaValidatorStub.acceptingAll(vertx);
        shareService = mock(ShareService.class);
        controller.setShareService(shareService);
        room = new JsonObject().put("id", "room-1").put("owner", OWNER).put("collab", false);
        doAnswer(later(right(room))).when(roomService).get(eq("room-1"), any());
        doAnswer(later(right(room))).when(roomService).update(eq("room-1"), any(), any());
        doAnswer(later(right(new JsonArray()))).when(roomService).getSharedWithMe(eq("room-1"), any(), any());
        doAnswer(later(right(new JsonObject().put("shared", true)))).when(shareService).share(anyString(), anyString(), any(), any());
    }

    @After
    public void restoreValidator() {
        validator.restore();
    }

    @SuppressWarnings("unchecked")
    private static Message<JsonObject> message(JsonObject body) {
        Message<JsonObject> message = mock(Message.class);
        when(message.body()).thenReturn(body);
        return message;
    }

    private Future<ControllerServer.Reply> invite(Object invitees) {
        return call(controller::sendInvitation).method(HttpMethod.POST).param("id", "room-1")
                .json(new JsonObject().put("subject", "Réunion").put("body", "Rejoignez la salle").put("invitees", invitees)).send();
    }

    private static JsonArray invitees(int count) {
        JsonArray invitees = new JsonArray();
        for (int i = 0; i < count; i++) {
            invitees.add("user-" + i);
        }
        return invitees;
    }

    private List<JsonArray> recipientsOfEachMail() {
        List<JsonArray> recipients = new ArrayList<>();
        for (JsonObject mail : sentMails) {
            recipients.add(mail.getJsonObject("message").getJsonArray("cci"));
        }
        return recipients;
    }

    private Future<ControllerServer.Reply> share(JsonObject users) {
        return call(controller::shareResource).method(HttpMethod.PUT).param("id", "room-1")
                .json(new JsonObject().put("users", users).put("groups", new JsonObject()).put("bookmarks", new JsonObject())).send();
    }

    @Test
    public void invitationIsSentOnceToEachInviteeInBlindCopy(TestContext ctx) {
        moduleConfig.put("zimbra-max-recipients", 2);

        invite(new JsonArray().add("user-a").add("user-b").add("user-a").add("user-c")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            List<JsonArray> recipients = recipientsOfEachMail();
            ctx.assertEquals(2, recipients.size());
            ctx.assertEquals(new JsonArray().add("user-a").add("user-b"), recipients.get(0));
            ctx.assertEquals(new JsonArray().add("user-c"), recipients.get(1));
            JsonObject mail = sentMails.get(0);
            ctx.assertEquals("send", mail.getString("action"));
            ctx.assertEquals(OWNER, mail.getString("userId"));
            ctx.assertEquals("Réunion", mail.getJsonObject("message").getString("subject"));
            ctx.assertEquals("Rejoignez la salle", mail.getJsonObject("message").getString("body"));
            ctx.assertEquals(new JsonArray(), mail.getJsonObject("message").getJsonArray("to"));
        }));
    }

    @Test
    public void mailServerTakesFiftyRecipientsPerMailByDefault(TestContext ctx) {
        invite(invitees(120)).onComplete(ctx.asyncAssertSuccess(reply -> {
            List<JsonArray> recipients = recipientsOfEachMail();
            ctx.assertEquals(3, recipients.size());
            ctx.assertEquals(50, recipients.get(0).size());
            ctx.assertEquals(50, recipients.get(1).size());
            ctx.assertEquals(20, recipients.get(2).size());
        }));
    }

    @Test
    public void invitationWithoutInviteeIsRefused(TestContext ctx) {
        invite(new JsonArray()).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            ctx.assertTrue(sentMails.isEmpty());
        }));
    }

    @Test
    public void invitationRefusedByTheMessagingAnswersAnError(TestContext ctx) {
        conversationAnswer = () -> Future.succeededFuture(message(new JsonObject().put("status", "error").put("message", "quota")));

        invite(invitees(3)).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void invitationAnswersAnErrorWhenTheMessagingIsDown(TestContext ctx) {
        conversationAnswer = () -> Future.failedFuture("no handler for org.entcore.conversation");

        invite(invitees(3)).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void inviteesAreTheUsersAndGroupsTheSenderCanSee(TestContext ctx) {
        invite(new JsonArray().add("user-a").add("group-b").add("user-a")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            verify(userService).filterVisibles(OWNER, new HashSet<>(Arrays.asList("user-a", "group-b")));
        }));
    }

    @Test
    public void invitationToSomeoneTheSenderCannotSeeIsRefused(TestContext ctx) {
        doReturn(Future.succeededFuture(Collections.singleton("user-a"))).when(userService).filterVisibles(anyString(), any());

        invite(new JsonArray().add("user-a").add("user-of-another-school")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(403, reply.status());
            ctx.assertTrue(sentMails.isEmpty());
        }));
    }

    @Test
    public void invitationIsNotSentWhileTheInviteesCannotBeChecked(TestContext ctx) {
        doReturn(Future.failedFuture("communication down")).when(userService).filterVisibles(anyString(), any());

        invite(invitees(3)).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(500, reply.status());
            ctx.assertTrue(sentMails.isEmpty());
        }));
    }

    @Test
    public void invitationToMoreInviteesThanTheCapIsRefused(TestContext ctx) {
        moduleConfig.put("invitation-max-invitees", 3);

        invite(invitees(4)).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            ctx.assertEquals("webconference.invitation.error.too.many", reply.json().getString("error"));
            verify(userService, never()).filterVisibles(anyString(), any());
            ctx.assertTrue(sentMails.isEmpty());
        }));
    }

    @Test
    public void invitationTakesFiveHundredInviteesByDefault(TestContext ctx) {
        invite(invitees(500)).compose(fiveHundred -> {
            ctx.assertEquals(200, fiveHundred.status());
            return invite(invitees(501));
        }).onComplete(ctx.asyncAssertSuccess(fiveHundredAndOne -> ctx.assertEquals(400, fiveHundredAndOne.status())));
    }

    @Test
    public void inviteesThatAreNotIdsAreRefused(TestContext ctx) {
        invite(new JsonArray().add("user-a").add(42)).compose(number -> {
            ctx.assertEquals(400, number.status());
            return invite(new JsonArray().add("user-a").add(""));
        }).compose(empty -> {
            ctx.assertEquals(400, empty.status());
            return invite("user-a");
        }).onComplete(ctx.asyncAssertSuccess(notAList -> {
            ctx.assertEquals(400, notAList.status());
            verify(userService, never()).filterVisibles(anyString(), any());
            ctx.assertTrue(sentMails.isEmpty());
        }));
    }

    @Test
    public void sharingKeepsTheRightsOfTheUserWhoShares(TestContext ctx) {
        doAnswer(later(right(new JsonArray().add(new JsonObject().put("action", WebConference.MANAGER_SHARING_BEHAVIOUR)))))
                .when(roomService).getSharedWithMe(eq("room-1"), any(), any());

        share(new JsonObject().put("user-2", new JsonArray().add(WebConference.CONTRIB_SHARING_BEHAVIOUR))).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(new JsonObject().put("shared", true), reply.json());
            ArgumentCaptor<JsonObject> payload = ArgumentCaptor.forClass(JsonObject.class);
            verify(shareService).share(eq(OWNER), eq("room-1"), payload.capture(), any());
            JsonObject users = payload.getValue().getJsonObject("users");
            ctx.assertEquals(new JsonArray().add(WebConference.MANAGER_SHARING_BEHAVIOUR), users.getJsonArray(OWNER));
            ctx.assertEquals(new JsonArray().add(WebConference.CONTRIB_SHARING_BEHAVIOUR), users.getJsonArray("user-2"));
        }));
    }

    @Test
    public void roomSharedWithContributorsBecomesCollaborative(TestContext ctx) {
        share(new JsonObject().put("user-2", new JsonArray().add(WebConference.CONTRIB_SHARING_BEHAVIOUR))).onComplete(ctx.asyncAssertSuccess(reply -> {
            ArgumentCaptor<JsonObject> saved = ArgumentCaptor.forClass(JsonObject.class);
            verify(roomService).update(eq("room-1"), saved.capture(), any());
            ctx.assertTrue(saved.getValue().getBoolean("collab"));
        }));
    }

    @Test
    public void roomItsOwnerSharesWithNobodyIsNotCollaborative(TestContext ctx) {
        room.put("collab", true);

        share(new JsonObject()).onComplete(ctx.asyncAssertSuccess(reply -> {
            ArgumentCaptor<JsonObject> saved = ArgumentCaptor.forClass(JsonObject.class);
            verify(roomService).update(eq("room-1"), saved.capture(), any());
            ctx.assertFalse(saved.getValue().getBoolean("collab"));
        }));
    }

    @Test
    public void kindOfMemberLeftOutOfTheShareIsSharedWithNobody(TestContext ctx) {
        call(controller::shareResource).method(HttpMethod.PUT).param("id", "room-1").json(new JsonObject()).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(200, reply.status());
                    ArgumentCaptor<JsonObject> payload = ArgumentCaptor.forClass(JsonObject.class);
                    verify(shareService).share(eq(OWNER), eq("room-1"), payload.capture(), any());
                    ctx.assertEquals(new JsonObject().put(OWNER, new JsonArray()), payload.getValue().getJsonObject("users"));
                    ctx.assertEquals(new JsonObject(), payload.getValue().getJsonObject("groups"));
                    ctx.assertEquals(new JsonObject(), payload.getValue().getJsonObject("bookmarks"));
                }));
    }

    @Test
    public void sharingRefusedByTheShareServiceIsReported(TestContext ctx) {
        doAnswer(later(left("invalid share"))).when(shareService).share(anyString(), anyString(), any(), any());

        share(new JsonObject()).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            ctx.assertEquals("invalid share", reply.json().getString("error"));
        }));
    }

    @Test
    public void sharingAnswersAnErrorWhenTheRightsOfTheUserCannotBeRead(TestContext ctx) {
        doAnswer(later(left("database down"))).when(roomService).getSharedWithMe(eq("room-1"), any(), any());

        share(new JsonObject()).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(500, reply.status());
            verify(shareService, never()).share(anyString(), anyString(), any(), any());
        }));
    }
}
