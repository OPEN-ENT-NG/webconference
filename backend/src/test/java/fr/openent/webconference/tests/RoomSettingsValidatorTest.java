package fr.openent.webconference.tests;

import fr.openent.webConference.helper.RoomSettingsValidator;
import io.vertx.core.json.JsonObject;
import org.entcore.common.user.UserInfos;
import org.junit.Test;

import java.util.Collections;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

public class RoomSettingsValidatorTest {
    private static UserInfos userOf(String structure) {
        UserInfos user = new UserInfos();
        user.setStructures(Collections.singletonList(structure));
        return user;
    }

    private static JsonObject room(String structure) {
        return new JsonObject().put("name", "Maths").put("structure", structure);
    }

    @Test
    public void onlyPeerTubeLinksAreAllowedForStreaming() {
        assertTrue(RoomSettingsValidator.isAllowedStreamingLink("rtmp://peertube.example.org/live"));
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink("rtmp://stream.example.com/live"));
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink(null));
    }

    @Test
    public void roomOfAStructureOfTheUserIsValid() {
        assertNull(RoomSettingsValidator.validate(room("structure-1"), userOf("structure-1"), null));
    }

    @Test
    public void roomWithoutStructureIsValid() {
        assertNull(RoomSettingsValidator.validate(room(""), userOf("structure-1"), null));
        assertNull(RoomSettingsValidator.validate(new JsonObject().put("name", "Maths"), userOf("structure-1"), null));
    }

    @Test
    public void roomOfAnotherStructureIsRefused() {
        assertEquals(RoomSettingsValidator.STRUCTURE_NOT_ALLOWED,
                RoomSettingsValidator.validate(room("structure-2"), userOf("structure-1"), null));
        assertEquals(RoomSettingsValidator.STRUCTURE_NOT_ALLOWED,
                RoomSettingsValidator.validate(room("structure-2"), new UserInfos(), null));
    }

    @Test
    public void roomKeepsItsCurrentStructure() {
        assertNull(RoomSettingsValidator.validate(room("structure-2"), userOf("structure-1"), "structure-2"));
    }

    @Test
    public void streamingNeedsAnAllowedLink() {
        JsonObject room = room("structure-1").put("allow_streaming", true);

        assertEquals(RoomSettingsValidator.STREAMING_LINK_NOT_ALLOWED,
                RoomSettingsValidator.validate(room.copy().put("streaming_link", "rtmp://stream.example.com/live"), userOf("structure-1"), null));
        assertEquals(RoomSettingsValidator.STREAMING_LINK_NOT_ALLOWED,
                RoomSettingsValidator.validate(room.copy(), userOf("structure-1"), null));
        assertNull(RoomSettingsValidator.validate(room.copy().put("streaming_link", "rtmp://peertube.example.org/live"), userOf("structure-1"), null));
    }

    @Test
    public void linkIsNotCheckedWithoutStreaming() {
        JsonObject room = room("structure-1").put("allow_streaming", false).put("streaming_link", "rtmp://stream.example.com/live");

        assertNull(RoomSettingsValidator.validate(room, userOf("structure-1"), null));
    }
}
