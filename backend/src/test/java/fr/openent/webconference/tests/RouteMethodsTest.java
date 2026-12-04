package fr.openent.webconference.tests;

import io.vertx.core.json.JsonObject;
import org.junit.Test;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;

/**
 * The platform checks the XSRF token on POST, PUT and DELETE only: an action reachable by GET runs for anyone
 * who merely displays an image or follows a link pointing at it. The routes are read from the bindings the
 * annotation processor generated, the ones the platform serves.
 */
public class RouteMethodsTest {
    private static final Set<String> GET = Collections.singleton("GET");
    private static final Set<String> POST = Collections.singleton("POST");

    private static Map<String, Set<String>> httpMethodsOf(String controller) throws IOException {
        String bindings = "routes/fr.openent.webConference.controller." + controller + ".json";
        Map<String, Set<String>> httpMethods = new HashMap<>();
        try (InputStream in = RouteMethodsTest.class.getClassLoader().getResourceAsStream(bindings)) {
            assertNotNull(bindings, in);
            BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            String line;
            while ((line = reader.readLine()) != null) {
                if (!line.trim().isEmpty()) {
                    JsonObject route = new JsonObject(line);
                    httpMethods.computeIfAbsent(route.getString("method"), method -> new HashSet<>()).add(route.getString("httpMethod"));
                }
            }
        }
        return httpMethods;
    }

    @Test
    public void sessionActionsOfARoomAreOnlyReachableByPost() throws IOException {
        Map<String, Set<String>> routes = httpMethodsOf("RoomController");

        assertEquals(POST, routes.get("end"));
        assertEquals(POST, routes.get("startStream"));
        assertEquals(POST, routes.get("stopStream"));
        assertEquals(POST, routes.get("join"));
        assertEquals(POST, routes.get("sendInvitation"));
    }

    @Test
    public void linksToARoomOnlyOpenItsJoinPage() throws IOException {
        assertEquals(GET, httpMethodsOf("RoomController").get("joinPage"));
        assertEquals(GET, httpMethodsOf("WebConferenceController").get("joinView"));
    }
}
