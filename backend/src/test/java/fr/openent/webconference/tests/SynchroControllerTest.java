package fr.openent.webconference.tests;

import fr.openent.webConference.controller.SynchroController;
import fr.openent.webConference.service.StructureService;
import io.vertx.core.Vertx;
import io.vertx.core.json.JsonArray;
import io.vertx.ext.unit.TestContext;
import io.vertx.ext.unit.junit.VertxUnitRunner;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import static fr.openent.webconference.tests.Stubs.callback;
import static fr.openent.webconference.tests.Stubs.left;
import static fr.openent.webconference.tests.Stubs.right;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;

@RunWith(VertxUnitRunner.class)
public class SynchroControllerTest {
    private Vertx vertx;
    private ControllerServer server;
    private SynchroController controller;
    private StructureService structureService;

    @Before
    public void setUp(TestContext ctx) {
        vertx = Vertx.vertx();
        structureService = mock(StructureService.class);
        controller = new SynchroController();
        Fields.set(controller, "structureService", structureService);
        ControllerServer.start(vertx).onComplete(ctx.asyncAssertSuccess(started -> server = started));
    }

    @After
    public void tearDown(TestContext ctx) {
        vertx.close(ctx.asyncAssertSuccess());
    }

    @Test
    public void platformUaisAreListed(TestContext ctx) {
        JsonArray uais = new JsonArray().add("0750001A").add("0750002B");
        doAnswer(callback(right(uais))).when(structureService).getPlatformUAIs(any());

        server.call(controller::getStructuresUAI).send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(200, reply.status());
            ctx.assertEquals(uais, reply.jsonArray());
        }));
    }

    @Test
    public void directoryFailureIsReported(TestContext ctx) {
        doAnswer(callback(left("neo4j down"))).when(structureService).getPlatformUAIs(any());

        server.call(controller::getStructuresUAI).send().onComplete(ctx.asyncAssertSuccess(reply -> {
            ctx.assertEquals(400, reply.status());
            ctx.assertEquals("neo4j down", reply.json().getString("error"));
        }));
    }
}
