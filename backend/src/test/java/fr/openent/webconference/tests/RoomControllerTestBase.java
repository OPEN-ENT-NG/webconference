package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.controller.RoomController;
import fr.openent.webConference.service.GuestLinkService;
import fr.openent.webConference.service.RoomService;
import fr.openent.webConference.service.SessionService;
import fr.openent.webConference.service.StructureService;
import fr.openent.webConference.service.impl.UserService;
import fr.openent.webConference.tiers.RoomProvider;
import io.vertx.core.Handler;
import io.vertx.core.Vertx;
import io.vertx.core.eventbus.EventBus;
import io.vertx.core.http.HttpServerRequest;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import org.entcore.common.events.EventStore;
import org.junit.After;
import org.junit.Before;
import org.mockito.stubbing.Answer;

import java.util.Arrays;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * The room routes with their services, the directory, the event bus and the video provider mocked:
 * what is checked is the controller's own logic (rights, error mapping, the fields it exposes).
 * Public, so that JUnit runs the setup of this class itself, before the setup of the test class.
 */
public abstract class RoomControllerTestBase {
    static final String OWNER = "owner-1";
    static final String HOST = "ent.example.com";
    static final String PROVIDER_SOURCE = "https://bbb.example.com";

    protected Vertx vertx;
    protected ControllerServer server;
    protected RoomController controller;
    protected JsonObject moduleConfig;
    protected RoomService roomService;
    protected SessionService sessionService;
    protected GuestLinkService guestLinkService;
    protected StructureService structureService;
    protected UserService userService;
    protected EventBus eventBus;
    protected EventStore eventStore;
    protected RoomProvider provider;
    protected ProviderPoolStub pool;
    private JsonObject platformConfig;

    @Before
    public void setUpController(TestContext ctx) {
        vertx = Vertx.vertx();
        roomService = mock(RoomService.class);
        sessionService = mock(SessionService.class);
        guestLinkService = mock(GuestLinkService.class);
        structureService = mock(StructureService.class);
        userService = mock(UserService.class);
        eventBus = mock(EventBus.class);
        eventStore = mock(EventStore.class);
        provider = mock(RoomProvider.class);
        when(provider.getSource()).thenReturn(PROVIDER_SOURCE);

        moduleConfig = new JsonObject();
        JsonObject configOfThisTest = moduleConfig;
        controller = new RoomController(eventBus, eventStore) {
            {
                // What the platform sets when it starts the module.
                config = configOfThisTest;
                pathPrefix = "/webconference";
            }
        };
        Fields.set(controller, "roomService", roomService);
        Fields.set(controller, "sessionService", sessionService);
        Fields.set(controller, "guestLinkService", guestLinkService);
        Fields.set(controller, "structureService", structureService);
        Fields.set(controller, "userService", userService);

        pool = ProviderPoolStub.withDefault(provider);
        platformConfig = WebConference.webconfConfig;
        WebConference.webconfConfig = new JsonObject().put("allow-public-link", true);
        ControllerServer.start(vertx).onComplete(ctx.asyncAssertSuccess(started -> server = started));
    }

    @After
    public void tearDownController(TestContext ctx) {
        pool.restore();
        WebConference.webconfConfig = platformConfig;
        vertx.close(ctx.asyncAssertSuccess());
    }

    /** A request coming through the platform proxy, from the room owner unless the test sets another session. */
    protected ControllerServer.Exchange call(Handler<HttpServerRequest> route) {
        return server.call(route)
                .header("X-Forwarded-Proto", "https")
                .header("X-Forwarded-Host", HOST)
                .session(ownerSession());
    }

    protected static JsonObject ownerSession() {
        return Stubs.session(OWNER, new JsonArray().add("structure-1"), new JsonArray().add("group-1"),
                WebConference.CREATE_WORKFLOW, WebConference.GUEST_LINK_WORKFLOW);
    }

    /** The room owner, allowed to create rooms but not to give out guest links. */
    protected static JsonObject ownerSessionWithoutGuestLinkRight() {
        return Stubs.session(OWNER, new JsonArray().add("structure-1"), new JsonArray().add("group-1"), WebConference.CREATE_WORKFLOW);
    }

    protected static JsonObject sessionOf(String userId, String... structures) {
        return Stubs.session(userId, new JsonArray(Arrays.asList((Object[]) structures)), new JsonArray());
    }

    protected <T> Answer<Void> later(T value) {
        return Stubs.callbackLater(vertx, value);
    }

    protected void usePlatformWithoutPublicLinks() {
        WebConference.webconfConfig = new JsonObject();
    }

    protected void useNoVideoProvider() {
        pool.restore();
        pool = ProviderPoolStub.empty();
    }
}
