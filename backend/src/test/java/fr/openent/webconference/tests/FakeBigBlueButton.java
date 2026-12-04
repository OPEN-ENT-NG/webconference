package fr.openent.webconference.tests;

import fr.openent.webConference.bigbluebutton.BigBlueButton;
import io.vertx.core.Future;
import io.vertx.core.MultiMap;
import io.vertx.core.Promise;
import io.vertx.core.Vertx;
import io.vertx.core.http.HttpServer;
import io.vertx.core.http.HttpServerRequest;

import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/** A BigBlueButton API on a local port: it records what the module asks and answers what the test scripted. */
final class FakeBigBlueButton {
    static final String API_ENDPOINT = "/bigbluebutton/api";
    static final String SECRET = "test-secret";
    static final String SOURCE = "https://ent.example.com";

    private final HttpServer server;
    private final Map<String, Reply> replies = new ConcurrentHashMap<>();
    private final List<Received> received = new CopyOnWriteArrayList<>();
    private final Map<String, Promise<Received>> awaited = new HashMap<>();

    private FakeBigBlueButton(Vertx vertx) {
        server = vertx.createHttpServer().requestHandler(this::answer);
    }

    static Future<FakeBigBlueButton> start(Vertx vertx) {
        FakeBigBlueButton bbb = new FakeBigBlueButton(vertx);
        return bbb.server.listen(0).map(listening -> bbb);
    }

    String host() {
        return "http://localhost:" + server.actualPort();
    }

    /** A module client signed with the test secret, pointing to this server. */
    BigBlueButton client(Vertx vertx) {
        return client(vertx, host());
    }

    /** A module client whose BBB refuses every connection: the port was free a moment ago. */
    static Future<BigBlueButton> unreachableClient(Vertx vertx) {
        return vertx.createHttpServer().requestHandler(request -> request.response().end())
                .listen(0)
                .compose(probe -> {
                    int port = probe.actualPort();
                    return probe.close().map(closed -> client(vertx, "http://localhost:" + port));
                });
    }

    private static BigBlueButton client(Vertx vertx, String host) {
        BigBlueButton client = new BigBlueButton();
        client.setHost(vertx, host);
        client.setApiEndpoint(API_ENDPOINT);
        client.setSecret(SECRET);
        client.setSource(SOURCE);
        client.setLogoutURL("");
        return client;
    }

    /** The action is the path after the API endpoint, such as "create" or "hooks/create". */
    void reply(String action, int status, String body) {
        replies.put(action, new Reply(status, body));
    }

    void reply(String action, String body) {
        reply(action, 200, body);
    }

    Received last() {
        return received.get(received.size() - 1);
    }

    /** Completes with the first request made for this action, for calls whose caller is not told when they end. */
    Future<Received> firstRequest(String action) {
        synchronized (received) {
            for (Received request : received) {
                if (request.action.equals(action)) {
                    return Future.succeededFuture(request);
                }
            }
            return awaited.computeIfAbsent(action, key -> Promise.promise()).future();
        }
    }

    private void answer(HttpServerRequest request) {
        String path = request.path();
        String action = path.substring(path.indexOf("/api/") + "/api/".length());
        Received receivedRequest = new Received(path, action, request.query(), MultiMap.caseInsensitiveMultiMap().addAll(request.headers()));
        Promise<Received> waiting;
        synchronized (received) {
            received.add(receivedRequest);
            waiting = awaited.remove(action);
        }
        Reply reply = replies.getOrDefault(action, new Reply(404, ""));
        request.response().setStatusCode(reply.status).putHeader("Content-Type", "text/xml").end(reply.body);
        if (waiting != null) {
            waiting.complete(receivedRequest);
        }
    }

    static String sha1(String value) {
        try {
            StringBuilder hex = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-1").digest(value.getBytes(StandardCharsets.UTF_8))) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    static String encoded(String value) {
        try {
            return URLEncoder.encode(value, StandardCharsets.UTF_8.name());
        } catch (UnsupportedEncodingException e) {
            throw new IllegalStateException(e);
        }
    }

    /** The query BBB expects: the parameters, then the checksum of the action, the parameters and the secret. */
    static String signed(String action, String parameters) {
        return parameters + "&checksum=" + sha1(action + parameters + SECRET);
    }

    static String response(String returnCode, String... elements) {
        StringBuilder xml = new StringBuilder("<response><returncode>").append(returnCode).append("</returncode>");
        for (int i = 0; i + 1 < elements.length; i += 2) {
            xml.append('<').append(elements[i]).append('>').append(elements[i + 1]).append("</").append(elements[i]).append('>');
        }
        return xml.append("</response>").toString();
    }

    static String failure(String messageKey) {
        return response("FAILED", "messageKey", messageKey, "message", "refused");
    }

    static final class Received {
        final String path;
        final String action;
        final String query;
        final MultiMap headers;

        private Received(String path, String action, String query, MultiMap headers) {
            this.path = path;
            this.action = action;
            this.query = query;
            this.headers = headers;
        }
    }

    private static final class Reply {
        private final int status;
        private final String body;

        private Reply(int status, String body) {
            this.status = status;
            this.body = body;
        }
    }
}
