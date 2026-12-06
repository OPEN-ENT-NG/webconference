package fr.openent.webconference.tests;

import fr.openent.webConference.bigbluebutton.BigBlueButton;
import fr.openent.webConference.tiers.MeetingStatus;
import fr.wseduc.webutils.Either;
import io.vertx.core.Future;
import io.vertx.core.Vertx;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.junit.After;
import org.junit.Before;
import org.junit.Ignore;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.function.Function;

import static fr.openent.webconference.tests.FakeBigBlueButton.API_ENDPOINT;
import static fr.openent.webconference.tests.FakeBigBlueButton.SOURCE;
import static fr.openent.webconference.tests.FakeBigBlueButton.encoded;
import static fr.openent.webconference.tests.FakeBigBlueButton.failure;
import static fr.openent.webconference.tests.FakeBigBlueButton.response;
import static fr.openent.webconference.tests.FakeBigBlueButton.signed;
import static fr.openent.webconference.tests.Stubs.answerOf;
import static fr.openent.webconference.tests.Stubs.onEventLoop;

/** Asking a BigBlueButton server about a meeting, its stream and the webhook. */
@RunWith(VertxUnitRunner.class)
public class BigBlueButtonQueryTest {
    private static final String UNREACHABLE_BUG = "BUG: this BigBlueButton call has no onFailure: when BBB cannot be reached "
            + "the handler is never called, so the route waiting for it never answers (GET /rooms hangs as soon as a room has an active session)";
    // A missing answer shows as a failure after this delay rather than after the runner's two minutes.
    private static final long NO_ANSWER_TIMEOUT_MS = 10000;

    private Vertx vertx;
    private FakeBigBlueButton server;
    private BigBlueButton bbb;

    @Before
    public void setUp(TestContext ctx) {
        vertx = Vertx.vertx();
        FakeBigBlueButton.start(vertx).onComplete(ctx.asyncAssertSuccess(started -> {
            server = started;
            bbb = started.client(vertx);
        }));
    }

    @After
    public void tearDown(TestContext ctx) {
        vertx.close(ctx.asyncAssertSuccess());
    }

    private Future<Either<String, Boolean>> isRunning(BigBlueButton client) {
        return answerOf(vertx, handler -> client.isMeetingRunning("m-1", handler));
    }

    private Future<Either<String, JsonObject>> meetingInfo(BigBlueButton client) {
        return answerOf(vertx, handler -> client.getMeetingInfo("m-1", handler));
    }

    private Future<Either<String, Boolean>> startStreaming(BigBlueButton client) {
        return answerOf(vertx, handler -> client.startStreaming("m-1", handler));
    }

    private Future<Either<String, Boolean>> stopStreaming(BigBlueButton client) {
        return answerOf(vertx, handler -> client.stopStreaming("m-1", handler));
    }

    private Future<Either<String, String>> addWebHook(BigBlueButton client) {
        return answerOf(vertx, handler -> client.addWebHook(SOURCE + "/webconference/webhook", handler));
    }

    private Future<Either<String, Boolean>> end(BigBlueButton client) {
        return answerOf(vertx, handler -> client.end("m-1", "mod-pw", handler));
    }

    private Future<MeetingStatus> meetingStatus(String meetingId) {
        return onEventLoop(vertx, () -> bbb.getMeetingStatus(meetingId));
    }

    private <T> void assertFailsWhenUnreachable(TestContext ctx, Function<BigBlueButton, Future<Either<String, T>>> call) {
        FakeBigBlueButton.unreachableClient(vertx)
                .compose(call)
                .onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void runningMeetingIsReportedRunning(TestContext ctx) {
        server.reply("isMeetingRunning", response("SUCCESS", "running", "true"));

        isRunning(bbb).onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertTrue(result.right().getValue());
            ctx.assertEquals(API_ENDPOINT + "/isMeetingRunning", server.last().path);
            ctx.assertEquals(signed("isMeetingRunning", "meetingID=m-1"), server.last().query);
            ctx.assertEquals(SOURCE, server.last().headers.get("Client-Server"));
        }));
    }

    @Test
    public void stoppedMeetingIsReportedNotRunning(TestContext ctx) {
        server.reply("isMeetingRunning", response("SUCCESS", "running", "false"));

        isRunning(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertFalse(result.right().getValue())));
    }

    @Test
    public void runningCheckRefusedByBbbFails(TestContext ctx) {
        server.reply("isMeetingRunning", failure("checksumError"));

        isRunning(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void runningCheckAnsweredWithAnHttpErrorFails(TestContext ctx) {
        server.reply("isMeetingRunning", 500, response("SUCCESS", "running", "true"));

        isRunning(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void unreadableRunningCheckFails(TestContext ctx) {
        server.reply("isMeetingRunning", "this is not xml");

        isRunning(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void meetingInfoGivesTheAttendanceCounts(TestContext ctx) {
        server.reply("getMeetingInfo", response("SUCCESS", "running", "true", "participantCount", "12", "moderatorCount", "2"));

        meetingInfo(bbb).onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertEquals(new JsonObject().put("running", "true").put("participantCount", "12").put("moderatorCount", "2"),
                    result.right().getValue());
            ctx.assertEquals(signed("getMeetingInfo", "meetingID=m-1"), server.last().query);
            ctx.assertEquals(SOURCE, server.last().headers.get("Client-Server"));
        }));
    }

    @Test
    public void meetingInfoRefusedByBbbFails(TestContext ctx) {
        server.reply("getMeetingInfo", failure("notFound"));

        meetingInfo(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void meetingInfoAnsweredWithAnHttpErrorFails(TestContext ctx) {
        server.reply("getMeetingInfo", 500, response("SUCCESS"));

        meetingInfo(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void unreadableMeetingInfoFails(TestContext ctx) {
        server.reply("getMeetingInfo", "this is not xml");

        meetingInfo(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void meetingStatusRequestIsSigned(TestContext ctx) {
        server.reply("getMeetingInfo", response("SUCCESS", "running", "true", "endTime", "0"));

        meetingStatus("m-1").onComplete(ctx.asyncAssertSuccess(status -> {
            ctx.assertEquals(MeetingStatus.RUNNING, status);
            ctx.assertEquals(signed("getMeetingInfo", "meetingID=m-1"), server.last().query);
            ctx.assertEquals(SOURCE, server.last().headers.get("Client-Server"));
        }));
    }

    @Test
    public void unreadableEndTimeDoesNotEndTheMeeting(TestContext ctx) {
        server.reply("getMeetingInfo", response("SUCCESS", "running", "true", "endTime", "soon"));

        meetingStatus("m-1").onComplete(ctx.asyncAssertSuccess(status -> ctx.assertEquals(MeetingStatus.RUNNING, status)));
    }

    @Test
    public void meetingStatusAnsweredWithAnHttpErrorFails(TestContext ctx) {
        server.reply("getMeetingInfo", 500, response("SUCCESS", "running", "true"));

        meetingStatus("m-1").onComplete(ctx.asyncAssertFailure());
    }

    @Test
    public void meetingStatusOnAnUnreachableServerFails(TestContext ctx) {
        FakeBigBlueButton.unreachableClient(vertx)
                .compose(client -> client.getMeetingStatus("m-1"))
                .onComplete(ctx.asyncAssertFailure());
    }

    @Test
    public void startStreamingSendsASignedRequest(TestContext ctx) {
        server.reply("startStream", response("SUCCESS"));

        startStreaming(bbb).onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertTrue(result.right().getValue());
            ctx.assertEquals(signed("startStream", "meetingID=m-1"), server.last().query);
            ctx.assertEquals(SOURCE, server.last().headers.get("Client-Server"));
        }));
    }

    @Test
    public void startStreamingAnsweredWithAnHttpErrorFails(TestContext ctx) {
        server.reply("startStream", 500, "");

        startStreaming(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void stopStreamingSendsASignedRequest(TestContext ctx) {
        server.reply("stopStream", response("SUCCESS"));

        stopStreaming(bbb).onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertTrue(result.right().getValue());
            ctx.assertEquals(signed("stopStream", "meetingID=m-1"), server.last().query);
        }));
    }

    @Test
    public void stopStreamingAnsweredWithAnHttpErrorFails(TestContext ctx) {
        server.reply("stopStream", 500, "");

        stopStreaming(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void webhookRegistrationIsSignedAndGivesTheHookId(TestContext ctx) {
        server.reply("hooks/create", response("SUCCESS", "hookID", "7"));

        addWebHook(bbb).onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertEquals("7", result.right().getValue());
            ctx.assertEquals(API_ENDPOINT + "/hooks/create", server.last().path);
            ctx.assertEquals(signed("hooks/create", "callbackURL=" + encoded(SOURCE + "/webconference/webhook")),
                    server.last().query);
        }));
    }

    @Test
    public void webhookRegistrationRefusedByBbbFails(TestContext ctx) {
        server.reply("hooks/create", failure("createHookError"));

        addWebHook(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void webhookRegistrationAnsweredWithAnHttpErrorFails(TestContext ctx) {
        server.reply("hooks/create", 500, response("SUCCESS"));

        addWebHook(bbb).onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Ignore(UNREACHABLE_BUG)
    @Test(timeout = NO_ANSWER_TIMEOUT_MS)
    public void runningCheckOnAnUnreachableServerFails(TestContext ctx) {
        assertFailsWhenUnreachable(ctx, this::isRunning);
    }

    @Ignore(UNREACHABLE_BUG)
    @Test(timeout = NO_ANSWER_TIMEOUT_MS)
    public void meetingInfoOnAnUnreachableServerFails(TestContext ctx) {
        assertFailsWhenUnreachable(ctx, this::meetingInfo);
    }

    @Ignore(UNREACHABLE_BUG)
    @Test(timeout = NO_ANSWER_TIMEOUT_MS)
    public void endOnAnUnreachableServerFails(TestContext ctx) {
        assertFailsWhenUnreachable(ctx, this::end);
    }

    @Ignore(UNREACHABLE_BUG)
    @Test(timeout = NO_ANSWER_TIMEOUT_MS)
    public void startStreamingOnAnUnreachableServerFails(TestContext ctx) {
        assertFailsWhenUnreachable(ctx, this::startStreaming);
    }

    @Ignore(UNREACHABLE_BUG)
    @Test(timeout = NO_ANSWER_TIMEOUT_MS)
    public void stopStreamingOnAnUnreachableServerFails(TestContext ctx) {
        assertFailsWhenUnreachable(ctx, this::stopStreaming);
    }

    @Ignore(UNREACHABLE_BUG)
    @Test(timeout = NO_ANSWER_TIMEOUT_MS)
    public void webhookRegistrationOnAnUnreachableServerFails(TestContext ctx) {
        assertFailsWhenUnreachable(ctx, this::addWebHook);
    }
}
