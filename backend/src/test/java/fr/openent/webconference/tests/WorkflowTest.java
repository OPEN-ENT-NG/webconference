package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.helper.Workflow;
import org.junit.Test;

import static fr.openent.webconference.tests.Stubs.user;
import static org.junit.Assert.assertFalse;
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

    // The session lists the workflow under its display name; the technical name must not match.
    @Test
    public void rightIsMatchedOnTheDisplayName() {
        assertFalse(Workflow.hasRight(user("user-1", WebConference.CREATE_WORKFLOW),
                "fr.openent.webConference.controller.SomeController|" + WebConference.CREATE_WORKFLOW));
    }
}
