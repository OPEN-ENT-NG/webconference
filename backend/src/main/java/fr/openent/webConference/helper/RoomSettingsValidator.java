package fr.openent.webConference.helper;

import fr.openent.webConference.core.constants.Field;
import io.vertx.core.json.JsonObject;
import org.entcore.common.user.UserInfos;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.regex.Pattern;

public final class RoomSettingsValidator {
    public static final String STRUCTURE_NOT_ALLOWED = "webconference.room.structure.not.allowed";
    public static final String STREAMING_LINK_NOT_ALLOWED = "webconference.room.streaming.allowed.error";
    public static final String STREAMING_KEY_INVALID = "webconference.room.streaming.key.invalid";

    // Same rule as the front end (frontend/src/utils/streaming.ts): BigBlueButton pushes the meeting to
    // this RTMP address, so it must name a PeerTube host in the host itself, not in the path or the user info.
    private static final Pattern STREAMING_HOST = Pattern.compile("peertube", Pattern.CASE_INSENSITIVE);
    // The key is appended to the link after a slash: no character may turn it into another path or a query.
    private static final Pattern STREAMING_KEY = Pattern.compile("[A-Za-z0-9_-]{1,128}");

    private RoomSettingsValidator() {
    }

    public static boolean isAllowedStreamingLink(String link) {
        if (link == null) {
            return false;
        }
        try {
            URI uri = new URI(link);
            String scheme = uri.getScheme();
            return ("rtmp".equalsIgnoreCase(scheme) || "rtmps".equalsIgnoreCase(scheme))
                    && uri.getRawUserInfo() == null
                    && uri.getHost() != null
                    && STREAMING_HOST.matcher(uri.getHost()).find();
        } catch (URISyntaxException e) {
            return false;
        }
    }

    public static boolean isValidStreamingKey(String key) {
        return key != null && STREAMING_KEY.matcher(key).matches();
    }

    public static boolean isAllowedStream(String link, String key) {
        return isAllowedStreamingLink(link) && isValidStreamingKey(key);
    }

    // Returns the i18n key of the first invalid setting, or null when the room can be saved.
    // saved is the room as stored (null on creation): a manager of another structure keeps its structure,
    // and stream settings saved before these rules are accepted as long as they do not change.
    public static String validate(JsonObject room, UserInfos user, JsonObject saved) {
        JsonObject stored = saved != null ? saved : new JsonObject();
        if (!isAllowedStructure(room.getString(Field.STRUCTURE), user, stored.getString(Field.STRUCTURE))) {
            return STRUCTURE_NOT_ALLOWED;
        }
        if (!Boolean.TRUE.equals(room.getBoolean(Field.ALLOW_STREAMING))) {
            return null;
        }
        String link = room.getString(Field.STREAMING_LINK);
        if (!isUnchanged(link, stored.getString(Field.STREAMING_LINK)) && !isAllowedStreamingLink(link)) {
            return STREAMING_LINK_NOT_ALLOWED;
        }
        String key = room.getString(Field.STREAMING_KEY);
        if (!isUnchanged(key, stored.getString(Field.STREAMING_KEY)) && !isValidStreamingKey(key)) {
            return STREAMING_KEY_INVALID;
        }
        return null;
    }

    private static boolean isUnchanged(String value, String storedValue) {
        return value != null && value.equals(storedValue);
    }

    // A room of a structure the owner is not in would list that structure's open rooms to them.
    private static boolean isAllowedStructure(String structure, UserInfos user, String currentStructure) {
        if (structure == null || structure.isEmpty() || structure.equals(currentStructure)) {
            return true;
        }
        return user.getStructures() != null && user.getStructures().contains(structure);
    }
}
