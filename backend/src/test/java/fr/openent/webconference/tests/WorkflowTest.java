package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.helper.Workflow;
import io.vertx.core.json.JsonObject;
import org.junit.Test;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

import static fr.openent.webconference.tests.Stubs.user;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

public class WorkflowTest {
    @Test
    public void userWithTheWorkflowHasTheRight() {
        assertTrue(Workflow.hasRight(user("user-1", WebConference.VIEW_WORKFLOW, WebConference.CREATE_WORKFLOW), WebConference.CREATE_WORKFLOW));
    }

    @Test
    public void userWithOtherWorkflowsHasNotTheRight() {
        assertFalse(Workflow.hasRight(user("user-1", WebConference.VIEW_WORKFLOW, WebConference.STREAMING_WORKFLOW), WebConference.CREATE_WORKFLOW));
    }

    @Test
    public void userWithoutWorkflowHasNoRight() {
        assertFalse(Workflow.hasRight(user("user-1"), WebConference.VIEW_WORKFLOW));
    }

    // The admin console lists the workflow rights the annotation processor declared: the guest link right
    // has no route of its own, only its declaration.
    @Test
    public void guestLinkRightIsDeclaredAsAWorkflow() throws IOException {
        String declarations = "securedaction/SecuredAction-fr.openent.webConference.controller.RoomController.json";
        try (InputStream in = WorkflowTest.class.getClassLoader().getResourceAsStream(declarations)) {
            assertNotNull(declarations, in);
            BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            assertTrue(reader.lines().filter(line -> !line.trim().isEmpty()).map(JsonObject::new).anyMatch(action ->
                    WebConference.GUEST_LINK_WORKFLOW.equals(action.getString("displayName"))
                            && "WORKFLOW".equals(action.getString("type"))
                            && "fr.openent.webConference.controller.RoomController|initGuestLinkRight".equals(action.getString("name"))));
        }
    }

    // The session lists the workflow under its display name; the technical name must not match.
    @Test
    public void rightIsMatchedOnTheDisplayName() {
        assertFalse(Workflow.hasRight(user("user-1", WebConference.CREATE_WORKFLOW),
                "fr.openent.webConference.controller.SomeController|" + WebConference.CREATE_WORKFLOW));
    }
}
