package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.security.RoomFilter;
import fr.wseduc.webutils.http.Binding;
import fr.wseduc.webutils.http.HttpMethod;
import fr.wseduc.webutils.security.ActionType;
import io.vertx.core.Future;
import io.vertx.core.Promise;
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
import org.mockito.InOrder;
import org.mockito.Mockito;

import java.util.Arrays;
import java.util.regex.Pattern;

import static fr.openent.webconference.tests.Stubs.user;

/** The SQL itself is checked against PostgreSQL by the integration tests: here, the decision made from its answer. */
@RunWith(VertxUnitRunner.class)
public class RoomFilterTest {
    private static final Binding GET_ROOM = new Binding(HttpMethod.GET, Pattern.compile(""),
            "fr.openent.webConference.controller.RoomController|get", ActionType.RESOURCE);
    private static final String SHARED_ACTION = "fr-openent-webConference-controller-RoomController|get";

    private Vertx vertx;
    private SqlStub sql;
    private volatile JsonObject persistorAnswer;
    private HttpServerRequest request;

    @Before
    public void setUp() {
        vertx = Vertx.vertx();
        sql = SqlStub.answering(vertx, statement -> persistorAnswer);
        request = Mockito.mock(HttpServerRequest.class);
        Mockito.when(request.getParam("id")).thenReturn("42");
    }

    @After
    public void tearDown(TestContext ctx) {
        sql.restore();
        vertx.close(ctx.asyncAssertSuccess());
    }

    private Future<Boolean> authorize(UserInfos user) {
        Promise<Boolean> authorized = Promise.promise();
        new RoomFilter().authorize(request, GET_ROOM, user, authorized::complete);
        return authorized.future();
    }

    private static UserInfos creator(String... groups) {
        UserInfos user = user("user-1", WebConference.CREATE_WORKFLOW);
        user.setGroupsIds(groups.length == 0 ? null : Arrays.asList(groups));
        return user;
    }

    @Test
    public void userSharedOrOwningTheRoomIsAuthorized(TestContext ctx) {
        persistorAnswer = SqlStub.count(1);

        authorize(creator("group-1", "group-2")).onComplete(ctx.asyncAssertSuccess(authorized -> {
            ctx.assertTrue(authorized);
            ctx.assertEquals(new JsonArray().add("user-1").add("group-1").add("group-2").add(SHARED_ACTION).add("user-1").add(42),
                    sql.statements().get(0).getJsonArray("values"));
            InOrder order = Mockito.inOrder(request);
            order.verify(request).pause();
            order.verify(request).resume();
        }));
    }

    @Test
    public void userWithoutGroupsIsCheckedAlone(TestContext ctx) {
        persistorAnswer = SqlStub.count(1);

        authorize(creator()).onComplete(ctx.asyncAssertSuccess(authorized -> {
            ctx.assertTrue(authorized);
            ctx.assertEquals(new JsonArray().add("user-1").add(SHARED_ACTION).add("user-1").add(42),
                    sql.statements().get(0).getJsonArray("values"));
        }));
    }

    @Test
    public void userNeitherSharedNorOwnerIsRefused(TestContext ctx) {
        persistorAnswer = SqlStub.count(0);

        authorize(creator("group-1")).onComplete(ctx.asyncAssertSuccess(ctx::assertFalse));
    }

    @Test
    public void sharedUserWithoutTheCreateWorkflowIsRefused(TestContext ctx) {
        persistorAnswer = SqlStub.count(1);

        authorize(user("user-1", WebConference.VIEW_WORKFLOW)).onComplete(ctx.asyncAssertSuccess(ctx::assertFalse));
    }

    @Test
    public void databaseErrorRefusesAccess(TestContext ctx) {
        persistorAnswer = SqlStub.error("connection lost");

        authorize(creator("group-1")).onComplete(ctx.asyncAssertSuccess(authorized -> {
            ctx.assertFalse(authorized);
            Mockito.verify(request).resume();
        }));
    }
}
