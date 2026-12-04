package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.controller.WebConferenceController;
import io.vertx.core.Vertx;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.entcore.common.events.EventStore;
import org.junit.After;
import org.junit.Before;
import org.junit.Ignore;
import org.junit.Test;
import org.junit.runner.RunWith;

import static org.mockito.Mockito.mock;

/** The configuration routes. The view routes only render the React page, which needs the templates. */
@RunWith(VertxUnitRunner.class)
public class WebConferenceControllerTest {
    private Vertx vertx;
    private ControllerServer server;
    private JsonObject platformConfig;

    @Before
    public void setUp(TestContext ctx) {
        vertx = Vertx.vertx();
        platformConfig = WebConference.webconfConfig;
        ControllerServer.start(vertx).onComplete(ctx.asyncAssertSuccess(started -> server = started));
    }

    @After
    public void tearDown(TestContext ctx) {
        WebConference.webconfConfig = platformConfig;
        vertx.close(ctx.asyncAssertSuccess());
    }

    private static WebConferenceController controllerWith(JsonObject moduleConfig) {
        WebConference.webconfConfig = moduleConfig;
        return new WebConferenceController(mock(EventStore.class)) {
            {
                config = moduleConfig;
            }
        };
    }

    private static JsonObject bbb(String secret) {
        return new JsonObject().put("host", "https://bbb.example.com").put("api_endpoint", "/bigbluebutton/api").put("secret", secret);
    }

    @Test
    public void publicLinksFollowThePlatformFlag(TestContext ctx) {
        WebConferenceController controller = controllerWith(new JsonObject().put("allow-public-link", true));

        server.call(controller::get).send().onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(new JsonObject().put("allow_public_link", true), reply.json())));
    }

    @Test
    public void publicLinksAreOffByDefault(TestContext ctx) {
        WebConferenceController controller = controllerWith(new JsonObject());

        server.call(controller::get).send().onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(new JsonObject().put("allow_public_link", false), reply.json())));
    }

    @Test
    public void configurationIsGivenWithoutTheBbbSecret(TestContext ctx) {
        JsonObject moduleConfig = new JsonObject().put("app-address", "/webconference").put("bigbluebutton", bbb("s3cr3t"));
        WebConferenceController controller = controllerWith(moduleConfig);

        server.call(controller::getConfig).send().onComplete(ctx.asyncAssertSuccess(reply -> {
            JsonObject given = reply.json();
            ctx.assertEquals("/webconference", given.getString("app-address"));
            ctx.assertEquals("https://bbb.example.com", given.getJsonObject("bigbluebutton").getString("host"));
            ctx.assertEquals("**********", given.getJsonObject("bigbluebutton").getString("secret"));
            ctx.assertEquals("s3cr3t", moduleConfig.getJsonObject("bigbluebutton").getString("secret"));
        }));
    }

    @Test
    public void configurationWithoutBbbIsGivenAsItIs(TestContext ctx) {
        JsonObject moduleConfig = new JsonObject().put("app-address", "/webconference");
        WebConferenceController controller = controllerWith(moduleConfig);

        server.call(controller::getConfig).send().onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(moduleConfig, reply.json())));
    }

    @Ignore("BUG: WebConferenceController.getConfig reads bigbluebutton with getJsonObject: with several BBB servers "
            + "(a JSON array, supported by RoomProviderPool) it throws a ClassCastException, and those secrets would not be masked")
    @Test
    public void configurationWithSeveralBbbServersIsGivenWithoutTheirSecrets(TestContext ctx) {
        WebConferenceController controller = controllerWith(new JsonObject()
                .put("bigbluebutton", new JsonArray().add(bbb("secret-a")).add(bbb("secret-b"))));

        server.call(controller::getConfig).send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertFalse(reply.text().contains("secret-a"));
            ctx.assertFalse(reply.text().contains("secret-b"));
        }));
    }

    @Test
    public void sharingConfigurationIsGiven(TestContext ctx) {
        JsonObject share = new JsonObject().put("overrideDefaultActions", new JsonArray().add("webconference.contrib"));
        WebConferenceController controller = controllerWith(new JsonObject().put("share", share));

        server.call(controller::getConfigShare).send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(share, reply.json());
        }));
    }

    @Test
    public void missingSharingConfigurationIsNotFound(TestContext ctx) {
        WebConferenceController controller = controllerWith(new JsonObject());

        server.call(controller::getConfigShare).send().onComplete(ctx.asyncAssertSuccess(reply ->
                ctx.assertEquals(404, reply.status())));
    }
}
