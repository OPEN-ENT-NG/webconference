package fr.openent.webconference.tests;

import fr.openent.webConference.service.impl.UserService;
import io.vertx.core.AsyncResult;
import io.vertx.core.Future;
import io.vertx.core.Handler;
import io.vertx.core.eventbus.DeliveryOptions;
import io.vertx.core.eventbus.EventBus;
import io.vertx.core.eventbus.Message;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** What a user can see is the communication module's answer, asked for the very ids to check. */
@RunWith(VertxUnitRunner.class)
public class UserServiceTest {
    private static final String COMMUNICATION = "wse.communication.users";

    private final List<JsonObject> asked = new CopyOnWriteArrayList<>();
    private EventBus eventBus;
    private volatile AsyncResult<Message<JsonArray>> communicationAnswer;

    @Before
    @SuppressWarnings("unchecked")
    public void setUp() {
        eventBus = mock(EventBus.class);
        doAnswer(invocation -> {
            asked.add(invocation.getArgument(1));
            Handler<AsyncResult<Message<JsonArray>>> replyHandler = invocation.getArgument(3);
            replyHandler.handle(communicationAnswer);
            return eventBus;
        }).when(eventBus).request(eq(COMMUNICATION), any(), any(DeliveryOptions.class), any(Handler.class));
    }

    @SuppressWarnings("unchecked")
    private static Message<JsonArray> message(JsonArray body) {
        Message<JsonArray> message = mock(Message.class);
        when(message.body()).thenReturn(body);
        return message;
    }

    @Test
    public void onlyTheUsersAndGroupsTheUserCanSeeAreKept(TestContext ctx) {
        communicationAnswer = Future.succeededFuture(message(new JsonArray()
                .add(new JsonObject().put("id", "user-a").put("displayName", "Anne"))
                .add(new JsonObject().put("id", "group-b").put("name", "6e B"))));

        new UserService(eventBus).filterVisibles("owner-1", Arrays.asList("user-a", "group-b", "user-of-another-school"))
                .onComplete(ctx.asyncAssertSuccess(visibles -> {
                    ctx.assertEquals(new HashSet<>(Arrays.asList("user-a", "group-b")), visibles);
                    ctx.assertEquals(1, asked.size());
                    ctx.assertEquals("visiblesIdentities", asked.get(0).getString("action"));
                    JsonObject request = asked.get(0).getJsonObject("request");
                    ctx.assertEquals("owner-1", request.getString("userId"));
                    ctx.assertEquals(new JsonArray().add("user-a").add("group-b").add("user-of-another-school"),
                            request.getJsonArray("expectedVisiblesIds"));
                }));
    }

    @Test
    public void communicationFailureFailsTheCheck(TestContext ctx) {
        communicationAnswer = Future.failedFuture("no handler for " + COMMUNICATION);

        new UserService(eventBus).filterVisibles("owner-1", Arrays.asList("user-a"))
                .onComplete(ctx.asyncAssertFailure());
    }
}
