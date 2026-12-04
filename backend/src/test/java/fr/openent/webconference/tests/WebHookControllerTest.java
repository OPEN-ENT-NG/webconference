package fr.openent.webconference.tests;

import fr.openent.webConference.controller.WebHookController;
import fr.openent.webConference.service.SessionService;
import fr.openent.webConference.tiers.MeetingStatus;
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

import static fr.openent.webconference.tests.BigBlueButtonEventTest.webhookPayload;
import static fr.openent.webconference.tests.Stubs.await;
import static fr.openent.webconference.tests.Stubs.callback;
import static fr.openent.webconference.tests.Stubs.right;
import static org.junit.Assert.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * BBB calls the webhook, but anyone can: a meeting is only closed once BBB itself confirms it ended.
 * The route answers before reading the event, so the checks wait for the work that follows.
 */
@RunWith(VertxUnitRunner.class)
public class WebHookControllerTest {
    private static final long PROCESSING_MS = 2000;
    private static final long QUIET_MS = 300;
    private static final String SESSION = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
    private static final String OTHER_SESSION = "16fd2706-8baf-433b-82eb-8c7fada847da";

    private Vertx vertx;
    private ControllerServer server;
    private WebHookController controller;
    private SessionService sessionService;
    private RoomProvider provider;
    private ProviderPoolStub pool;

    @Before
    public void setUp(TestContext ctx) {
        vertx = Vertx.vertx();
        sessionService = mock(SessionService.class);
        provider = mock(RoomProvider.class);
        controller = new WebHookController();
        Fields.set(controller, "sessionService", sessionService);
        pool = ProviderPoolStub.withDefault(provider);
        when(sessionService.getRoom(SESSION)).thenReturn(Future.succeededFuture(new JsonObject().put("id", "room-1")));
        doAnswer(callback(right(new JsonObject()))).when(sessionService).end(eq(SESSION), any());
        ControllerServer.start(vertx).onComplete(ctx.asyncAssertSuccess(started -> server = started));
    }

    @After
    public void tearDown(TestContext ctx) {
        pool.restore();
        vertx.close(ctx.asyncAssertSuccess());
    }

    private ControllerServer.Reply post(String payload) {
        return await(server.call(controller::webhook).method(HttpMethod.POST).uri("/webconference/webhook").form(payload).send());
    }

    @Test
    public void meetingEndConfirmedByBbbEndsTheSession() {
        when(provider.getMeetingStatus(SESSION)).thenReturn(Future.succeededFuture(MeetingStatus.ENDED));

        assertEquals(204, post(webhookPayload("meeting-ended", SESSION)).status());

        verify(sessionService, timeout(PROCESSING_MS)).end(eq(SESSION), any());
    }

    @Test
    public void meetingStillRunningForBbbIsNotEnded() {
        when(provider.getMeetingStatus(SESSION)).thenReturn(Future.succeededFuture(MeetingStatus.RUNNING));

        post(webhookPayload("meeting-ended", SESSION));

        verify(provider, timeout(PROCESSING_MS)).getMeetingStatus(SESSION);
        verify(sessionService, after(QUIET_MS).never()).end(anyString(), any());
    }

    @Test
    public void meetingBbbCannotBeAskedAboutIsNotEnded() {
        when(provider.getMeetingStatus(SESSION)).thenReturn(Future.failedFuture("BBB unreachable"));

        post(webhookPayload("meeting-ended", SESSION));

        verify(provider, timeout(PROCESSING_MS)).getMeetingStatus(SESSION);
        verify(sessionService, after(QUIET_MS).never()).end(anyString(), any());
    }

    @Test
    public void unknownOrEndedSessionIsNotCheckedWithBbb() {
        when(sessionService.getRoom(OTHER_SESSION)).thenReturn(Future.succeededFuture(null));

        post(webhookPayload("meeting-ended", OTHER_SESSION));

        verify(sessionService, timeout(PROCESSING_MS)).getRoom(OTHER_SESSION);
        verify(provider, after(QUIET_MS).never()).getMeetingStatus(anyString());
        verify(sessionService, never()).end(anyString(), any());
    }

    @Test
    public void sessionLookupFailureEndsNothing() {
        when(sessionService.getRoom(SESSION)).thenReturn(Future.failedFuture("database down"));

        post(webhookPayload("meeting-ended", SESSION));

        verify(sessionService, timeout(PROCESSING_MS)).getRoom(SESSION);
        verify(sessionService, after(QUIET_MS).never()).end(anyString(), any());
    }

    @Test
    public void sessionOfARoomWithoutVideoProviderIsNotEnded() {
        pool.restore();
        pool = ProviderPoolStub.empty();

        post(webhookPayload("meeting-ended", SESSION));

        verify(sessionService, timeout(PROCESSING_MS)).getRoom(SESSION);
        verify(sessionService, after(QUIET_MS).never()).end(anyString(), any());
    }

    @Test
    public void meetingTheModuleDidNotNameIsNotLookedUp() {
        assertEquals(204, post(webhookPayload("meeting-ended", "session-1")).status());
        post(webhookPayload("meeting-ended", SESSION.toUpperCase()));
        post(webhookPayload("meeting-ended", "' OR 1=1 --"));

        verify(sessionService, after(QUIET_MS).never()).getRoom(anyString());
        verify(provider, never()).getMeetingStatus(anyString());
    }

    @Test
    public void meetingEndWithoutItsMeetingIsIgnored() {
        String payload = "event=" + FakeBigBlueButton.encoded("[{\"data\":{\"id\":\"meeting-ended\"}}]") + "&timestamp=1700000000000";

        assertEquals(204, post(payload).status());

        verify(sessionService, after(QUIET_MS).never()).getRoom(anyString());
    }

    @Test
    public void otherEventsAreIgnored() {
        assertEquals(204, post(webhookPayload("user-joined", SESSION)).status());

        verify(sessionService, after(QUIET_MS).never()).getRoom(anyString());
    }

    @Test
    public void unreadableEventIsIgnored() {
        assertEquals(204, post("event=not-json").status());

        verify(sessionService, after(QUIET_MS).never()).getRoom(anyString());
    }

    @Test
    public void webhookCheckAnswersNoContent() {
        assertEquals(204, await(server.call(controller::getWebHook).uri("/webconference/Webhook").send()).status());
    }
}
