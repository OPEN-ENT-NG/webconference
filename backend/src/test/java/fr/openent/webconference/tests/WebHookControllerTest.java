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
        when(sessionService.getRoom("session-1")).thenReturn(Future.succeededFuture(new JsonObject().put("id", "room-1")));
        doAnswer(callback(right(new JsonObject()))).when(sessionService).end(eq("session-1"), any());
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
        when(provider.getMeetingStatus("session-1")).thenReturn(Future.succeededFuture(MeetingStatus.ENDED));

        assertEquals(204, post(webhookPayload("meeting-ended", "session-1")).status());

        verify(sessionService, timeout(PROCESSING_MS)).end(eq("session-1"), any());
    }

    @Test
    public void meetingStillRunningForBbbIsNotEnded() {
        when(provider.getMeetingStatus("session-1")).thenReturn(Future.succeededFuture(MeetingStatus.RUNNING));

        post(webhookPayload("meeting-ended", "session-1"));

        verify(provider, timeout(PROCESSING_MS)).getMeetingStatus("session-1");
        verify(sessionService, after(QUIET_MS).never()).end(anyString(), any());
    }

    @Test
    public void meetingBbbCannotBeAskedAboutIsNotEnded() {
        when(provider.getMeetingStatus("session-1")).thenReturn(Future.failedFuture("BBB unreachable"));

        post(webhookPayload("meeting-ended", "session-1"));

        verify(provider, timeout(PROCESSING_MS)).getMeetingStatus("session-1");
        verify(sessionService, after(QUIET_MS).never()).end(anyString(), any());
    }

    @Test
    public void unknownSessionIsNotCheckedWithBbb() {
        when(sessionService.getRoom("session-2")).thenReturn(Future.succeededFuture(null));

        post(webhookPayload("meeting-ended", "session-2"));

        verify(sessionService, timeout(PROCESSING_MS)).getRoom("session-2");
        verify(provider, after(QUIET_MS).never()).getMeetingStatus(anyString());
        verify(sessionService, never()).end(anyString(), any());
    }

    @Test
    public void sessionLookupFailureEndsNothing() {
        when(sessionService.getRoom("session-1")).thenReturn(Future.failedFuture("database down"));

        post(webhookPayload("meeting-ended", "session-1"));

        verify(sessionService, timeout(PROCESSING_MS)).getRoom("session-1");
        verify(sessionService, after(QUIET_MS).never()).end(anyString(), any());
    }

    @Test
    public void sessionOfARoomWithoutVideoProviderIsNotEnded() {
        pool.restore();
        pool = ProviderPoolStub.empty();

        post(webhookPayload("meeting-ended", "session-1"));

        verify(sessionService, timeout(PROCESSING_MS)).getRoom("session-1");
        verify(sessionService, after(QUIET_MS).never()).end(anyString(), any());
    }

    @Test
    public void otherEventsAreIgnored() {
        assertEquals(204, post(webhookPayload("user-joined", "session-1")).status());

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
