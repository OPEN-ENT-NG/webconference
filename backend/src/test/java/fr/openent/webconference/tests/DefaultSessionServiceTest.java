package fr.openent.webconference.tests;

import fr.openent.webConference.service.SessionService;
import fr.openent.webConference.service.impl.DefaultSessionService;
import io.vertx.core.Vertx;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

/** The webhook looks a meeting up among the open sessions only: an ended one is never checked again with BBB. */
@RunWith(VertxUnitRunner.class)
public class DefaultSessionServiceTest {
    private static final String SESSION = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

    private Vertx vertx;
    private SqlStub sql;
    private volatile JsonObject persistorAnswer;
    private final SessionService service = new DefaultSessionService();

    @Before
    public void setUp() {
        vertx = Vertx.vertx();
        sql = SqlStub.answering(vertx, statement -> persistorAnswer);
    }

    @After
    public void tearDown(TestContext ctx) {
        sql.restore();
        vertx.close(ctx.asyncAssertSuccess());
    }

    private static JsonObject rows(JsonArray... rows) {
        JsonArray results = new JsonArray();
        for (JsonArray row : rows) {
            results.add(row);
        }
        return new JsonObject().put("status", "ok")
                .put("fields", new JsonArray().add("id").add("structure"))
                .put("results", results);
    }

    @Test
    public void openSessionGivesItsRoom(TestContext ctx) {
        persistorAnswer = rows(new JsonArray().add("room-1").add("structure-1"));

        service.getRoom(SESSION).onComplete(ctx.asyncAssertSuccess(room -> {
            ctx.assertEquals("room-1", room.getString("id"));
            ctx.assertEquals("structure-1", room.getString("structure"));
            JsonObject statement = sql.statements().get(0);
            ctx.assertTrue(statement.getString("statement").contains("s.end_date IS NULL"));
            ctx.assertEquals(new JsonArray().add(SESSION), statement.getJsonArray("values"));
        }));
    }

    @Test
    public void unknownOrEndedSessionGivesNoRoom(TestContext ctx) {
        persistorAnswer = rows();

        service.getRoom(SESSION).onComplete(ctx.asyncAssertSuccess(room -> ctx.assertNull(room)));
    }

    @Test
    public void databaseFailureFailsTheLookup(TestContext ctx) {
        persistorAnswer = SqlStub.error("connection lost");

        service.getRoom(SESSION).onComplete(ctx.asyncAssertFailure());
    }
}
