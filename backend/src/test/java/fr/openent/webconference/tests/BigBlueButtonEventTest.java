package fr.openent.webconference.tests;

import fr.openent.webConference.bigbluebutton.Event;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import org.junit.Test;

import static fr.openent.webconference.tests.FakeBigBlueButton.encoded;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

/** The form BBB posts to the webhook: event=[{"data": {...}}]&timestamp=... */
public class BigBlueButtonEventTest {
    static String webhookPayload(String type, String meetingId) {
        JsonObject data = new JsonObject()
                .put("type", "event")
                .put("id", type)
                .put("attributes", new JsonObject().put("meeting", new JsonObject()
                        .put("internal-meeting-id", "internal-1")
                        .put("external-meeting-id", meetingId)));
        return "event=" + encoded(new JsonArray().add(new JsonObject().put("data", data)).encode()) + "&timestamp=1700000000000";
    }

    @Test
    public void meetingEndedEventIsRecognised() {
        Event event = new Event(webhookPayload("meeting-ended", "session-1"));

        assertEquals("meeting-ended", event.getType());
        assertEquals("session-1", event.getMeetingId());
        assertTrue(event.isMeetingEnded());
        assertEquals("internal-1", event.getEvent().getJsonObject("attributes").getJsonObject("meeting").getString("internal-meeting-id"));
    }

    @Test
    public void otherEventsAreNotAnEnd() {
        Event event = new Event(webhookPayload("user-joined", "session-1"));

        assertEquals("user-joined", event.getType());
        assertFalse(event.isMeetingEnded());
    }

    // The webhook route relies on unreadable payloads failing with a RuntimeException to ignore them.
    @Test
    public void unreadablePayloadsAreRejected() {
        String[] payloads = {
                "",
                "timestamp=1700000000000",
                "event=" + encoded("not json") + "&timestamp=1700000000000",
                "event=" + encoded("[]") + "&timestamp=1700000000000",
                "event=" + encoded("[{\"data\":{\"id\":\"meeting-ended\"}}]"),
        };
        for (String payload : payloads) {
            try {
                new Event(payload);
                fail("Accepted the payload: " + payload);
            } catch (RuntimeException expected) {
                // Rejected as the webhook route expects.
            }
        }
    }
}
