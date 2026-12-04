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
    private static final String PEERTUBE_LINK = "rtmp://peertube.example.org/live";

    private static UserInfos userOf(String structure) {
        UserInfos user = new UserInfos();
        user.setStructures(Collections.singletonList(structure));
        return user;
    }

    private static JsonObject room(String structure) {
        return new JsonObject().put("name", "Maths").put("structure", structure);
    }

    private static JsonObject streamingRoom(String link, String key) {
        return room("structure-1").put("allow_streaming", true).put("streaming_link", link).put("streaming_key", key);
    }

    @Test
    public void streamGoesToAPeerTubeHostOverRtmp() {
        assertTrue(RoomSettingsValidator.isAllowedStreamingLink(PEERTUBE_LINK));
        assertTrue(RoomSettingsValidator.isAllowedStreamingLink("rtmps://live.PeerTube.example.org:1936/live"));
    }

    @Test
    public void streamCannotNamePeerTubeOutsideTheHost() {
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink("rtmp://evil.example/peertube"));
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink("rtmp://peertube@evil.example/live"));
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink("rtmp://evil.example/x?peertube"));
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink("file:///tmp/peertube"));
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink("https://peertube.example.org/live"));
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink("rtmp://stream.example.com/live"));
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink("rtmp://peertube example/live"));
        assertFalse(RoomSettingsValidator.isAllowedStreamingLink(null));
    }

    @Test
    public void streamKeyCannotChangeTheStreamAddress() {
        assertTrue(RoomSettingsValidator.isValidStreamingKey("3f2a-key_1"));
        assertFalse(RoomSettingsValidator.isValidStreamingKey("key?redirect=1"));
        assertFalse(RoomSettingsValidator.isValidStreamingKey("../other"));
        assertFalse(RoomSettingsValidator.isValidStreamingKey(""));
        assertFalse(RoomSettingsValidator.isValidStreamingKey(null));
        assertTrue(RoomSettingsValidator.isAllowedStream(PEERTUBE_LINK, "key-1"));
        assertFalse(RoomSettingsValidator.isAllowedStream(PEERTUBE_LINK, "key#1"));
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
        assertNull(RoomSettingsValidator.validate(room("structure-2"), userOf("structure-1"), room("structure-2")));
    }

    @Test
    public void streamingNeedsAnAllowedLinkAndKey() {
        UserInfos user = userOf("structure-1");

        assertNull(RoomSettingsValidator.validate(streamingRoom(PEERTUBE_LINK, "key-1"), user, null));
        assertEquals(RoomSettingsValidator.STREAMING_LINK_NOT_ALLOWED,
                RoomSettingsValidator.validate(streamingRoom("rtmp://evil.example/peertube", "key-1"), user, null));
        assertEquals(RoomSettingsValidator.STREAMING_LINK_NOT_ALLOWED,
                RoomSettingsValidator.validate(streamingRoom(null, "key-1"), user, null));
        assertEquals(RoomSettingsValidator.STREAMING_KEY_INVALID,
                RoomSettingsValidator.validate(streamingRoom(PEERTUBE_LINK, "key?x=1"), user, null));
        assertEquals(RoomSettingsValidator.STREAMING_KEY_INVALID,
                RoomSettingsValidator.validate(streamingRoom(PEERTUBE_LINK, null), user, null));
    }

    @Test
    public void streamSettingsSavedBeforeTheRulesAreKeptWhileUnchanged() {
        UserInfos user = userOf("structure-1");
        JsonObject saved = streamingRoom("rtmp://stream.example.com/live", "old key");

        assertNull(RoomSettingsValidator.validate(saved.copy().put("name", "Renamed"), user, saved));
        assertEquals(RoomSettingsValidator.STREAMING_LINK_NOT_ALLOWED,
                RoomSettingsValidator.validate(saved.copy().put("streaming_link", "rtmp://other.example.com/live"), user, saved));
        assertEquals(RoomSettingsValidator.STREAMING_KEY_INVALID,
                RoomSettingsValidator.validate(saved.copy().put("streaming_key", "new key"), user, saved));
    }

    @Test
    public void streamIsNotCheckedWithoutStreaming() {
        JsonObject room = streamingRoom("rtmp://stream.example.com/live", "key?x").put("allow_streaming", false);

        assertNull(RoomSettingsValidator.validate(room, userOf("structure-1"), null));
    }
}
