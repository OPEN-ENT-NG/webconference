package fr.openent.webConference.helper;

import fr.openent.webConference.core.constants.Field;
import io.vertx.core.json.JsonObject;
import org.entcore.common.user.UserInfos;

import java.util.Collections;
import java.util.List;
import java.util.regex.Pattern;

public final class RoomSettingsValidator {
    public static final String STRUCTURE_NOT_ALLOWED = "webconference.room.structure.not.allowed";
    public static final String STREAMING_LINK_NOT_ALLOWED = "webconference.room.streaming.allowed.error";

    // Same platforms as the front end (frontend/src/utils/streaming.ts): each entry is matched as a
    // regular expression against the RTMP URL BigBlueButton pushes the stream to.
    private static final List<Pattern> ALLOWED_STREAMING_PLATFORMS = Collections.singletonList(Pattern.compile("peertube"));

    private RoomSettingsValidator() {
    }

    public static boolean isAllowedStreamingLink(String link) {
        return link != null && ALLOWED_STREAMING_PLATFORMS.stream().anyMatch(platform -> platform.matcher(link).find());
    }

    // Returns the i18n key of the first invalid setting, or null when the room can be saved.
    // currentStructure is the structure the room already has, kept by a manager of another structure.
    public static String validate(JsonObject room, UserInfos user, String currentStructure) {
        if (!isAllowedStructure(room.getString(Field.STRUCTURE), user, currentStructure)) {
            return STRUCTURE_NOT_ALLOWED;
        }
        if (Boolean.TRUE.equals(room.getBoolean(Field.ALLOW_STREAMING)) && !isAllowedStreamingLink(room.getString(Field.STREAMING_LINK))) {
            return STREAMING_LINK_NOT_ALLOWED;
        }
        return null;
    }

    // A room of a structure the owner is not in would list that structure's open rooms to them.
    private static boolean isAllowedStructure(String structure, UserInfos user, String currentStructure) {
        if (structure == null || structure.isEmpty() || structure.equals(currentStructure)) {
            return true;
        }
        return user.getStructures() != null && user.getStructures().contains(structure);
    }
}
