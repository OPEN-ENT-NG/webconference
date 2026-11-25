package fr.openent.webConference.helper;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.regex.Pattern;

public final class GuestLinkHelper {
    private static final Pattern TOKEN_FORMAT = Pattern.compile("[A-Za-z0-9_-]{43}");
    // Bidirectional marks would let a guest display a name that reads differently from what was typed.
    private static final Pattern HIDDEN_CHARS = Pattern.compile("[\\p{Cntrl}\\u061C\\u200E\\u200F\\u202A-\\u202E\\u2066-\\u2069]");
    private static final int MAX_NAME_LENGTH = 64;
    private static final int TOKEN_BYTES = 32;
    private static final SecureRandom RANDOM = new SecureRandom();

    private GuestLinkHelper() {
    }

    public static String generateToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public static boolean isValidToken(String token) {
        return token != null && TOKEN_FORMAT.matcher(token).matches();
    }

    /** Returns the cleaned guest name, or null when it is empty or longer than 64 characters. */
    public static String sanitizeName(String rawName) {
        if (rawName == null) {
            return null;
        }
        String name = HIDDEN_CHARS.matcher(rawName).replaceAll("").trim();
        return name.isEmpty() || name.length() > MAX_NAME_LENGTH ? null : name;
    }
}
