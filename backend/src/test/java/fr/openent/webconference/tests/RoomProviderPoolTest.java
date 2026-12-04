package fr.openent.webconference.tests;

import fr.openent.webConference.tiers.RoomProvider;
import fr.openent.webConference.tiers.RoomProviderPool;
import fr.wseduc.webutils.security.SecureHttpServerRequest;
import io.vertx.core.Vertx;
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
import org.mockito.Mockito;

import java.net.URI;
import java.util.Arrays;

import static fr.openent.webconference.tests.FakeBigBlueButton.SECRET;
import static fr.openent.webconference.tests.FakeBigBlueButton.SOURCE;
import static fr.openent.webconference.tests.FakeBigBlueButton.response;

@RunWith(VertxUnitRunner.class)
public class RoomProviderPoolTest {
    private static final String DOMAIN = "ent.example.com";

    private Vertx vertx;
    private FakeBigBlueButton server;

    @Before
    public void setUp(TestContext ctx) {
        vertx = Vertx.vertx();
        FakeBigBlueButton.start(vertx).onComplete(ctx.asyncAssertSuccess(started -> {
            server = started;
            server.reply("hooks/create", response("SUCCESS", "hookID", "1"));
        }));
    }

    @After
    public void tearDown(TestContext ctx) {
        vertx.close(ctx.asyncAssertSuccess());
    }

    /** One BBB server of the configuration; each gets its own API endpoint so the tests can tell them apart. */
    private JsonObject bbb(String apiEndpoint, String... scopes) {
        return new JsonObject()
                .put("scope", new JsonArray(Arrays.asList((Object[]) scopes)))
                .put("host", server.host())
                .put("api_endpoint", apiEndpoint)
                .put("secret", SECRET);
    }

    private RoomProviderPool pool(Object bigbluebutton) {
        JsonObject config = new JsonObject().put("host", SOURCE).put("app-address", "/webconference");
        if (bigbluebutton != null) {
            config.put("bigbluebutton", bigbluebutton);
        }
        RoomProviderPool pool = new RoomProviderPool();
        pool.init(vertx, vertx.eventBus(), config);
        return pool;
    }

    private RoomProviderPool scopedPool() {
        return pool(new JsonArray()
                .add(bbb("/a/api", "structure-a"))
                .add(bbb("/b/api", DOMAIN))
                .add(bbb("/c/api", "*")));
    }

    private static String endpointOf(RoomProvider provider) {
        String path = URI.create(provider.getRedirectURL("m-1", "Marie", "pw")).getPath();
        return path.substring(0, path.lastIndexOf("/join"));
    }

    private static HttpServerRequest requestTo(String host) {
        HttpServerRequest request = Mockito.mock(HttpServerRequest.class);
        Mockito.when(request.host()).thenReturn(host);
        return request;
    }

    private static JsonObject room(String structure) {
        return new JsonObject().put("id", "room-1").put("structure", structure);
    }

    private static UserInfos user(String... structures) {
        UserInfos user = new UserInfos();
        user.setUserId("user-1");
        user.setStructures(Arrays.asList(structures));
        return user;
    }

    @Test
    public void everyScopeOfAServerLeadsToThatServer(TestContext ctx) {
        RoomProviderPool pool = pool(new JsonArray()
                .add(bbb("/a/api", "structure-a1", "structure-a2"))
                .add(bbb("/b/api", DOMAIN)));

        pool.getInstanceForRoom(requestTo("other.example.com"), room("structure-a1")).onComplete(ctx.asyncAssertSuccess(first ->
                pool.getInstanceForRoom(requestTo("other.example.com"), room("structure-a2")).onComplete(ctx.asyncAssertSuccess(second -> {
                    ctx.assertEquals("/a/api", endpointOf(first));
                    ctx.assertTrue(first == second);
                }))));
        pool.getInstanceForRoom(requestTo(DOMAIN), room(null)).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/b/api", endpointOf(provider))));
    }

    @Test
    public void singleServerConfigurationServesEveryone(TestContext ctx) {
        RoomProviderPool pool = pool(bbb("/single/api"));

        pool.getInstanceForRoom(requestTo("other.example.com"), room("structure-x")).onComplete(ctx.asyncAssertSuccess(provider -> {
            ctx.assertEquals("/single/api", endpointOf(provider));
            ctx.assertEquals(SOURCE, provider.getSource());
        }));
        pool.getInstance(requestTo("other.example.com"), user()).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/single/api", endpointOf(provider))));
    }

    @Test
    public void everyConfiguredServerRegistersTheModuleWebhook(TestContext ctx) {
        pool(bbb("/single/api"));

        server.firstRequest("hooks/create").onComplete(ctx.asyncAssertSuccess(request ->
                ctx.assertEquals("/single/api/hooks/create", request.path)));
    }

    @Test
    public void moduleWithoutBbbConfigurationHasNoProvider(TestContext ctx) {
        RoomProviderPool pool = pool(null);

        pool.getInstanceForRoom(requestTo(DOMAIN), room("structure-a")).onComplete(ctx.asyncAssertFailure());
        pool.getInstance(requestTo(DOMAIN), user("structure-a")).onComplete(ctx.asyncAssertFailure());
    }

    @Test
    public void roomStructureComesBeforeTheDomainAndTheDefault(TestContext ctx) {
        RoomProviderPool pool = scopedPool();

        pool.getInstanceForRoom(requestTo(DOMAIN), room("structure-a")).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/a/api", endpointOf(provider))));
        pool.getInstanceForRoom(requestTo(DOMAIN), room("structure-x")).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/b/api", endpointOf(provider))));
        pool.getInstanceForRoom(requestTo("other.example.com"), room(null)).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/c/api", endpointOf(provider))));
    }

    @Test
    public void roomWithoutAnyMatchingServerIsRefused(TestContext ctx) {
        RoomProviderPool pool = pool(new JsonArray().add(bbb("/a/api", "structure-a")));

        pool.getInstanceForRoom(requestTo(DOMAIN), room("structure-b")).onComplete(ctx.asyncAssertFailure(error ->
                ctx.assertTrue(error.getMessage().contains("room-1"))));
    }

    @Test
    public void userStructureComesBeforeTheDomainAndTheDefault(TestContext ctx) {
        RoomProviderPool pool = scopedPool();

        pool.getInstance(requestTo(DOMAIN), user("structure-x", "structure-a")).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/a/api", endpointOf(provider))));
        pool.getInstance(requestTo(DOMAIN), user("structure-x")).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/b/api", endpointOf(provider))));
        pool.getInstance(requestTo("other.example.com"), user()).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/c/api", endpointOf(provider))));
    }

    @Test
    public void userWithoutStructuresFallsBackOnTheDomain(TestContext ctx) {
        UserInfos user = user();
        user.setStructures(null);

        scopedPool().getInstance(requestTo(DOMAIN), user).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/b/api", endpointOf(provider))));
    }

    @Test
    public void userWithoutAnyMatchingServerIsRefused(TestContext ctx) {
        RoomProviderPool pool = pool(new JsonArray().add(bbb("/a/api", "structure-a")));

        pool.getInstance(requestTo(DOMAIN), user("structure-b")).onComplete(ctx.asyncAssertFailure());
    }

    @Test
    public void requestUserIsTakenFromTheSession(TestContext ctx) {
        SecureHttpServerRequest request = new SecureHttpServerRequest(requestTo("other.example.com"));
        request.setSession(Stubs.session("user-1", new JsonArray().add("structure-a"), new JsonArray()));

        scopedPool().getInstance(request).onComplete(ctx.asyncAssertSuccess(provider ->
                ctx.assertEquals("/a/api", endpointOf(provider))));
    }
}
