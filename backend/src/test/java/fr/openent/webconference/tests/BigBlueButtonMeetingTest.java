package fr.openent.webconference.tests;

import fr.openent.webConference.bigbluebutton.BigBlueButton;
import fr.openent.webConference.bigbluebutton.ErrorCode;
import fr.wseduc.webutils.Either;
import io.vertx.core.Future;
import io.vertx.core.Vertx;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.Async;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.junit.After;
import org.junit.Before;
import org.junit.Ignore;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static fr.openent.webconference.tests.FakeBigBlueButton.API_ENDPOINT;
import static fr.openent.webconference.tests.FakeBigBlueButton.SOURCE;
import static fr.openent.webconference.tests.FakeBigBlueButton.encoded;
import static fr.openent.webconference.tests.FakeBigBlueButton.failure;
import static fr.openent.webconference.tests.FakeBigBlueButton.response;
import static fr.openent.webconference.tests.FakeBigBlueButton.signed;
import static fr.openent.webconference.tests.Stubs.answerOf;

/** Creating, joining and ending a meeting on a BigBlueButton server. */
@RunWith(VertxUnitRunner.class)
public class BigBlueButtonMeetingTest {
    private static final String CREATE_PARAMETERS = "name=Ma+salle+%C3%A9t%C3%A9&meetingID=m-1&moderatorPW=mod-pw&attendeePW=att-pw";
    private static final String CREATED = response("SUCCESS", "internalMeetingID", "internal-1");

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

    private Future<Either<String, String>> create(BigBlueButton client, boolean waitingRoom, String streamURL) {
        return answerOf(vertx, handler -> client.create("Ma salle été", "m-1", "room-1", "mod-pw", "att-pw", "0750001A", "fr",
                waitingRoom, streamURL, handler));
    }

    private Future<Either<String, String>> create() {
        return create(bbb, false, null);
    }

    private Future<Either<String, String>> join(BigBlueButton client) {
        return answerOf(vertx, handler -> client.join(joinUrl(), handler));
    }

    private Future<Either<String, Boolean>> end() {
        return answerOf(vertx, handler -> bbb.end("m-1", "mod-pw", handler));
    }

    private String joinUrl() {
        return server.host() + API_ENDPOINT + "/join?fullName=Marie&meetingID=m-1&password=att-pw&checksum=abc";
    }

    @Test
    public void createSendsASignedRequestWithTheRoomHeaders(TestContext ctx) {
        server.reply("create", CREATED);

        create().onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertEquals("internal-1", result.right().getValue());
            FakeBigBlueButton.Received request = server.last();
            ctx.assertEquals(API_ENDPOINT + "/create", request.path);
            ctx.assertEquals(signed("create", CREATE_PARAMETERS + "&guestPolicy=ALWAYS_ACCEPT"
                    + "&endWhenNoModerator=true&endWhenNoModeratorDelayInMinutes=2"), request.query);
            ctx.assertEquals(SOURCE, request.headers.get("Client-Server"));
            ctx.assertEquals("0750001A", request.headers.get("Client-Structure"));
            ctx.assertEquals("fr", request.headers.get("Client-Locale"));
            ctx.assertEquals("room-1", request.headers.get("Client-Room"));
        }));
    }

    @Test
    public void meetingWithAWaitingRoomMakesGuestsAskTheModerator(TestContext ctx) {
        server.reply("create", CREATED);

        create(bbb, true, null).onComplete(ctx.asyncAssertSuccess(result ->
                ctx.assertTrue(server.last().query.contains("&guestPolicy=ASK_MODERATOR&"))));
    }

    @Test
    public void streamAndLogoutUrlsAreEncodedAndSigned(TestContext ctx) {
        server.reply("create", CREATED);
        bbb.setLogoutURL("https://ent.example.com/webconference");

        create(bbb, false, "rtmp://stream.example.com/live/key").onComplete(ctx.asyncAssertSuccess(result ->
                ctx.assertEquals(signed("create", CREATE_PARAMETERS + "&guestPolicy=ALWAYS_ACCEPT"
                        + "&endWhenNoModerator=true&endWhenNoModeratorDelayInMinutes=2"
                        + "&streamURL=rtmp%3A%2F%2Fstream.example.com%2Flive%2Fkey"
                        + "&logoutURL=https%3A%2F%2Fent.example.com%2Fwebconference"), server.last().query)));
    }

    @Test
    public void blankLogoutUrlIsNotSent(TestContext ctx) {
        server.reply("create", CREATED);
        bbb.setLogoutURL("   ");

        create().onComplete(ctx.asyncAssertSuccess(result ->
                ctx.assertFalse(server.last().query.contains("logoutURL"))));
    }

    @Test
    public void creationRefusedForAPlatformLimitReportsItsErrorCode(TestContext ctx) {
        Future<Void> checks = Future.succeededFuture();
        for (ErrorCode code : ErrorCode.values()) {
            checks = checks
                    .compose(previous -> {
                        server.reply("create", failure(code.code()));
                        return create();
                    })
                    .map(result -> {
                        ctx.assertEquals(code.code(), result.left().getValue());
                        return null;
                    });
        }
        checks.onComplete(ctx.asyncAssertSuccess());
    }

    @Test
    public void limitReportedWithAnHttpErrorKeepsItsErrorCode(TestContext ctx) {
        server.reply("create", 503, failure(ErrorCode.TOO_MANY_SESSIONS.code()));

        create().onComplete(ctx.asyncAssertSuccess(result ->
                ctx.assertEquals(ErrorCode.TOO_MANY_SESSIONS.code(), result.left().getValue())));
    }

    @Test
    public void creationAnsweredWithAnHttpErrorFails(TestContext ctx) {
        server.reply("create", 500, CREATED);

        create().onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertTrue(result.isLeft());
            ctx.assertNull(ErrorCode.get(result.left().getValue()));
        }));
    }

    @Test
    public void creationRefusedForAnotherReasonFails(TestContext ctx) {
        server.reply("create", failure("idNotUnique"));

        create().onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertTrue(result.isLeft());
            ctx.assertNull(ErrorCode.get(result.left().getValue()));
        }));
    }

    @Ignore("BUG: BigBlueButton.create switches on ErrorCode.get(messageKey), which is null for any other key: "
            + "the switch throws a NullPointerException and the caller gets its toString instead of the generic message")
    @Test
    public void creationRefusedForAnotherReasonReportsTheGenericMessage(TestContext ctx) {
        server.reply("create", failure("idNotUnique"));

        create().onComplete(ctx.asyncAssertSuccess(result ->
                ctx.assertEquals("[WebConference@BigBlueButton] Failed to create meeting", result.left().getValue())));
    }

    @Ignore("BUG: BigBlueButton.create checks internalId == null, but XPath returns an empty string for a missing node: "
            + "a creation answer without internalMeetingID succeeds with an empty internal id")
    @Test
    public void creationAnswerWithoutInternalIdFails(TestContext ctx) {
        server.reply("create", response("SUCCESS"));

        create().onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void unreadableCreationAnswerFails(TestContext ctx) {
        server.reply("create", "this is not xml");

        create().onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void creationOnAnUnreachableServerFails(TestContext ctx) {
        FakeBigBlueButton.unreachableClient(vertx)
                .compose(client -> create(client, false, null))
                .onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void bbbAnswerCannotReadLocalFiles(TestContext ctx) throws Exception {
        Path secret = Files.createTempFile("webconference-xxe", ".txt");
        Files.write(secret, "local-secret".getBytes(StandardCharsets.UTF_8));
        server.reply("create", "<?xml version=\"1.0\"?><!DOCTYPE response [<!ENTITY leak SYSTEM \"" + secret.toUri() + "\">]>"
                + response("SUCCESS", "internalMeetingID", "&leak;"));

        create().onComplete(ctx.asyncAssertSuccess(result -> {
            secret.toFile().delete();
            ctx.assertFalse(result.isRight() && result.right().getValue().contains("local-secret"));
        }));
    }

    @Test
    public void joinCheckRedirectedByBbbSucceeds(TestContext ctx) {
        server.reply("join", 302, "");

        join(bbb).onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertTrue(result.isRight());
            ctx.assertEquals("fullName=Marie&meetingID=m-1&password=att-pw&checksum=abc", server.last().query);
        }));
    }

    @Test
    public void joinRefusedForAPlatformLimitReportsItsErrorCode(TestContext ctx) {
        Future<Void> checks = Future.succeededFuture();
        for (ErrorCode code : ErrorCode.values()) {
            checks = checks
                    .compose(previous -> {
                        server.reply("join", failure(code.code()));
                        return join(bbb);
                    })
                    .map(result -> {
                        ctx.assertEquals(code.code(), result.left().getValue());
                        return null;
                    });
        }
        checks.onComplete(ctx.asyncAssertSuccess());
    }

    @Test
    public void joinRefusedForAnotherReasonFails(TestContext ctx) {
        server.reply("join", failure("invalidPassword"));

        join(bbb).onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertTrue(result.isLeft());
            ctx.assertNull(ErrorCode.get(result.left().getValue()));
        }));
    }

    @Test
    public void unreadableJoinAnswerFails(TestContext ctx) {
        server.reply("join", "this is not xml");

        join(bbb).onComplete(ctx.asyncAssertSuccess(result ->
                ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void joinCheckOnAnUnreachableServerFails(TestContext ctx) {
        FakeBigBlueButton.unreachableClient(vertx)
                .compose(client -> join(client))
                .onComplete(ctx.asyncAssertSuccess(result -> ctx.assertTrue(result.isLeft())));
    }

    @Ignore("BUG: BigBlueButton.join reports an answer that is not a redirection but says FOUND as a failure, "
            + "then falls through and reports it again as a success: the caller is called twice")
    @Test
    public void joinCheckAnsweredWithoutRedirectionIsReportedOnce(TestContext ctx) {
        server.reply("join", response("FOUND"));
        List<Either<String, String>> answers = new CopyOnWriteArrayList<>();
        Async async = ctx.async();

        bbb.join(joinUrl(), answers::add);

        vertx.setTimer(500, timer -> {
            ctx.assertEquals(1, answers.size());
            ctx.assertTrue(answers.get(0).isLeft());
            async.complete();
        });
    }

    @Test
    public void endSendsASignedRequest(TestContext ctx) {
        server.reply("end", response("SUCCESS"));

        end().onComplete(ctx.asyncAssertSuccess(result -> {
            ctx.assertTrue(result.right().getValue());
            ctx.assertEquals(API_ENDPOINT + "/end", server.last().path);
            ctx.assertEquals(signed("end", "meetingID=m-1&password=mod-pw"), server.last().query);
            ctx.assertEquals(SOURCE, server.last().headers.get("Client-Server"));
        }));
    }

    @Test
    public void endRefusedByBbbFails(TestContext ctx) {
        server.reply("end", failure("notFound"));

        end().onComplete(ctx.asyncAssertSuccess(result ->
                ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void endAnsweredWithAnHttpErrorFails(TestContext ctx) {
        server.reply("end", 500, response("SUCCESS"));

        end().onComplete(ctx.asyncAssertSuccess(result ->
                ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void unreadableEndAnswerFails(TestContext ctx) {
        server.reply("end", "this is not xml");

        end().onComplete(ctx.asyncAssertSuccess(result ->
                ctx.assertTrue(result.isLeft())));
    }

    @Test
    public void userJoinUrlIsSignedWithTheEncodedName(TestContext ctx) {
        String parameters = "fullName=" + encoded("Élève & Co") + "&meetingID=m-1&password=mod-pw";

        ctx.assertEquals(server.host() + API_ENDPOINT + "/join?" + signed("join", parameters),
                bbb.getRedirectURL("m-1", "Élève & Co", "mod-pw"));
    }

    @Test
    public void newInstanceIsConfiguredAndRegistersTheWebhook(TestContext ctx) {
        server.reply("hooks/create", response("SUCCESS", "hookID", "1"));
        JsonObject conf = new JsonObject()
                .put("host", server.host())
                .put("api_endpoint", API_ENDPOINT)
                .put("secret", FakeBigBlueButton.SECRET);

        BigBlueButton instance = BigBlueButton.newInstance(vertx, SOURCE, "/webconference", conf);

        ctx.assertEquals(SOURCE, instance.getSource());
        ctx.assertTrue(instance.getRedirectURL("m-1", "Marie", "pw").startsWith(server.host() + API_ENDPOINT + "/join?"));
        server.firstRequest("hooks/create").onComplete(ctx.asyncAssertSuccess(request ->
                ctx.assertEquals(signed("hooks/create", "callbackURL=" + encoded(SOURCE + "/webconference/webhook")),
                        request.query)));
    }
}
