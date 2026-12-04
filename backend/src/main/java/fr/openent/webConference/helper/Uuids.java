package fr.openent.webConference.helper;

import java.util.regex.Pattern;

/** Rooms and sessions are named with random UUIDs, in their lower case text form. */
public final class Uuids {
    private static final Pattern UUID = Pattern.compile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$");

    private Uuids() {
    }

    public static boolean isUuid(String value) {
        return value != null && UUID.matcher(value).matches();
    }
}
