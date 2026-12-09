package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.controller.GuestController;
import fr.openent.webConference.helper.GuestLinkHelper;
import fr.openent.webConference.service.GuestLinkService;
import fr.openent.webConference.service.GuestLinkState;
import fr.openent.webConference.tiers.RoomProvider;
import io.vertx.core.Future;
import io.vertx.core.Vertx;
import io.vertx.core.http.HttpMethod;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.ArgumentCaptor;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyZeroInteractions;
import static org.mockito.Mockito.when;

/** The public guest routes, with the guest link service and the video provider mocked. The page itself needs the templates. */
@RunWith(VertxUnitRunner.class)
public class GuestControllerTest {
    private static final String TOKEN = GuestLinkHelper.generateToken();
    private static final String PROVIDER_URL = "https://bbb.example.com/bigbluebutton/api/join?guest=true";

    private Vertx vertx;
    private ControllerServer server;
    private GuestController controller;
    private GuestLinkService guestLinkService;
    private RoomProvider provider;
    private ProviderPoolStub pool;
    private JsonObject platformConfig;
    private JsonObject room;

    @Before
    public void setUp(TestContext ctx) {
        vertx = Vertx.vertx();
        guestLinkService = mock(GuestLinkService.class);
        provider = mock(RoomProvider.class);
        controller = new GuestController();
        Fields.set(controller, "guestLinkService", guestLinkService);
        pool = ProviderPoolStub.withDefault(provider);
        platformConfig = WebConference.webconfConfig;
        WebConference.webconfConfig = new JsonObject().put("allow-public-link", true);
        room = new JsonObject()
                .put("id", "room-1")
                .put("name", "Maths")
                .put("attendee_pw", "att-pw")
                .put("active_session", "session-1")
                .put("guest_session", "session-1");
        ControllerServer.start(vertx).onComplete(ctx.asyncAssertSuccess(started -> server = started));
    }

    @After
    public void tearDown(TestContext ctx) {
        pool.restore();
        WebConference.webconfConfig = platformConfig;
        vertx.close(ctx.asyncAssertSuccess());
    }

    private void linkIs(GuestLinkState state) {
        when(guestLinkService.findRoomByToken(TOKEN)).thenReturn(Future.succeededFuture(room));
        when(guestLinkService.resolveState(room, provider)).thenReturn(Future.succeededFuture(state));
        when(provider.getGuestRedirectURL(anyString(), anyString(), anyString())).thenReturn(PROVIDER_URL);
    }

    private Future<ControllerServer.Reply> status(String token) {
        return server.call(controller::status).uri("/webconference/pub/" + token + "/status").param("token", token).send();
    }

    private Future<ControllerServer.Reply> join(String token, String form) {
        return server.call(controller::join).method(HttpMethod.POST).uri("/webconference/pub/" + token + "/join")
                .param("token", token).form(form).send();
    }

    private static void assertGuestHeaders(TestContext ctx, ControllerServer.Reply reply) {
        ctx.assertEquals("no-store", reply.header("Cache-Control"));
        ctx.assertEquals("no-referrer", reply.header("Referrer-Policy"));
        ctx.assertEquals("noindex", reply.header("X-Robots-Tag"));
    }

    @Test
    public void statusTellsTheStateOfTheLink(TestContext ctx) {
        linkIs(GuestLinkState.OPEN);

        status(TOKEN).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(new JsonObject().put("state", "open"), reply.json());
            ctx.assertEquals("no-referrer", reply.header("Referrer-Policy"));
            ctx.assertEquals("noindex", reply.header("X-Robots-Tag"));
        }));
    }

    @Test
    public void statusIsNeverStored(TestContext ctx) {
        linkIs(GuestLinkState.OPEN);

        status(TOKEN).onComplete(ctx.asyncAssertSuccess(reply -> assertGuestHeaders(ctx, reply)));
    }

    @Test
    public void linkIsExpiredWhenThePlatformForbidsPublicLinks(TestContext ctx) {
        WebConference.webconfConfig = new JsonObject().put("allow-public-link", false);

        status(TOKEN).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(new JsonObject().put("state", "expired"), reply.json());
            verifyZeroInteractions(guestLinkService);
        }));
    }

    @Test
    public void malformedTokenIsExpiredWithoutLookingItUp(TestContext ctx) {
        status("not-a-token").onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(new JsonObject().put("state", "expired"), reply.json());
            verifyZeroInteractions(guestLinkService);
        }));
    }

    @Test
    public void unknownTokenIsExpired(TestContext ctx) {
        when(guestLinkService.findRoomByToken(TOKEN)).thenReturn(Future.succeededFuture(null));

        status(TOKEN).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(new JsonObject().put("state", "expired"), reply.json());
            verify(guestLinkService, never()).resolveState(any(), any());
        }));
    }

    @Test
    public void pollingGuestsShareTheStateForAFewSeconds(TestContext ctx) {
        linkIs(GuestLinkState.WAITING);

        status(TOKEN).compose(first -> status(TOKEN)).onComplete(ctx.asyncAssertSuccess(second -> {
            ctx.assertEquals(new JsonObject().put("state", "waiting"), second.json());
            verify(guestLinkService, times(1)).findRoomByToken(TOKEN);
            verify(guestLinkService, times(1)).resolveState(room, provider);
        }));
    }

    @Test
    public void statusLookupFailureAnswersAnError(TestContext ctx) {
        when(guestLinkService.findRoomByToken(TOKEN)).thenReturn(Future.failedFuture("database down"));

        status(TOKEN).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void roomWithoutVideoProviderAnswersAnError(TestContext ctx) {
        pool.restore();
        pool = ProviderPoolStub.empty();
        when(guestLinkService.findRoomByToken(TOKEN)).thenReturn(Future.succeededFuture(room));

        status(TOKEN).onComplete(ctx.asyncAssertSuccess(reply -> ctx.assertEquals(500, reply.status())));
    }

    @Test
    public void guestJoiningAnOpenLinkIsSentToTheSessionAsAGuest(TestContext ctx) {
        linkIs(GuestLinkState.OPEN);

        join(TOKEN, "name=+%E2%80%AEJean+Dupont+").onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(303, reply.status());
            ctx.assertEquals(PROVIDER_URL, reply.header("Location"));
            assertGuestHeaders(ctx, reply);
            ArgumentCaptor<String> displayName = ArgumentCaptor.forClass(String.class);
            verify(provider).getGuestRedirectURL(eq("session-1"), displayName.capture(), eq("att-pw"));
            ctx.assertTrue(displayName.getValue().startsWith("Jean Dupont ("), displayName.getValue());
            ctx.assertTrue(displayName.getValue().endsWith(")"), displayName.getValue());
        }));
    }

    @Test
    public void guestWithoutAValidNameIsSentBackWithAnError(TestContext ctx) {
        join(TOKEN, "name=+++").onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(303, reply.status());
            ctx.assertEquals("/webconference/pub/" + TOKEN + "?error=invalid-name", reply.header("Location"));
            assertGuestHeaders(ctx, reply);
            verifyZeroInteractions(guestLinkService);
        }));
    }

    @Test
    public void joinThatIsNotAFormSendsTheGuestBackWithAnError(TestContext ctx) {
        server.call(controller::join).method(HttpMethod.POST).uri("/webconference/pub/" + TOKEN + "/join")
                .param("token", TOKEN).json(new JsonObject().put("name", "Jean")).send()
                .onComplete(ctx.asyncAssertSuccess(reply -> {
                    ctx.assertEquals(303, reply.status());
                    ctx.assertEquals("/webconference/pub/" + TOKEN + "?error=invalid-name", reply.header("Location"));
                    assertGuestHeaders(ctx, reply);
                    verifyZeroInteractions(guestLinkService);
                }));
    }

    @Test
    public void malformedTokenIsNotEchoedInTheRedirection(TestContext ctx) {
        join("../../admin", "name=").onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals("/webconference/pub/invalid?error=invalid-name", reply.header("Location"))));
    }

    @Test
    public void guestJoiningBeforeTheSessionOpensGoesBackToTheWaitingPage(TestContext ctx) {
        linkIs(GuestLinkState.WAITING);

        join(TOKEN, "name=Jean").onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(303, reply.status());
            ctx.assertEquals("/webconference/pub/" + TOKEN, reply.header("Location"));
            verify(provider, never()).getGuestRedirectURL(anyString(), anyString(), anyString());
        }));
    }

    @Test
    public void guestJoiningAnExpiredLinkGoesBackToThePage(TestContext ctx) {
        WebConference.webconfConfig = new JsonObject();

        join(TOKEN, "name=Jean").onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals("/webconference/pub/" + TOKEN, reply.header("Location"));
            verifyZeroInteractions(guestLinkService);
        }));
    }

    @Test
    public void guestJoiningWhileTheLinkCannotBeCheckedIsToldItIsUnavailable(TestContext ctx) {
        when(guestLinkService.findRoomByToken(TOKEN)).thenReturn(Future.failedFuture("database down"));

        join(TOKEN, "name=Jean").onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals("/webconference/pub/" + TOKEN + "?error=unavailable", reply.header("Location"))));
    }

    @Test
    public void joiningChecksTheLinkAgainInsteadOfTrustingThePolledState(TestContext ctx) {
        linkIs(GuestLinkState.OPEN);

        status(TOKEN).compose(polled -> join(TOKEN, "name=Jean")).onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(PROVIDER_URL, reply.header("Location"));
            verify(guestLinkService, times(2)).findRoomByToken(TOKEN);
        }));
    }
}
