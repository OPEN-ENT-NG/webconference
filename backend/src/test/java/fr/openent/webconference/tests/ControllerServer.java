package fr.openent.webconference.tests;

import fr.wseduc.webutils.security.SecureHttpServerRequest;
import io.vertx.core.Future;
import io.vertx.core.Handler;
import io.vertx.core.MultiMap;
import io.vertx.core.Vertx;
import io.vertx.core.buffer.Buffer;
import io.vertx.core.http.HttpClient;
import io.vertx.core.http.HttpMethod;
import io.vertx.core.http.HttpServer;
import io.vertx.core.http.HttpServerRequest;
import io.vertx.core.http.RequestOptions;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;

import java.util.HashMap;
import java.util.Map;

/**
 * Serves one controller method on a local port, the way the platform router would: path parameters
 * added to the request, the session already attached, and a 500 when the method throws.
 */
final class ControllerServer {
    // A route that never answers fails the test instead of blocking it.
    private static final long IDLE_TIMEOUT_MS = 5000;

    private final HttpServer server;
    private final HttpClient client;
    private volatile Exchange current;

    private ControllerServer(Vertx vertx) {
        server = vertx.createHttpServer().requestHandler(this::dispatch);
        client = vertx.createHttpClient();
    }

    static Future<ControllerServer> start(Vertx vertx) {
        ControllerServer controllerServer = new ControllerServer(vertx);
        return controllerServer.server.listen(0).map(listening -> controllerServer);
    }

    Exchange call(Handler<HttpServerRequest> route) {
        return new Exchange(route);
    }

    private void dispatch(HttpServerRequest request) {
        Exchange exchange = current;
        exchange.params.forEach((name, value) -> request.params().set(name, value));
        SecureHttpServerRequest secured = new SecureHttpServerRequest(request);
        secured.setSession(exchange.session);
        try {
            exchange.route.handle(secured);
        } catch (RuntimeException e) {
            if (!request.response().ended()) {
                request.response().setStatusCode(500).end();
            }
        }
    }

    final class Exchange {
        private final Handler<HttpServerRequest> route;
        private final Map<String, String> params = new HashMap<>();
        private final MultiMap headers = MultiMap.caseInsensitiveMultiMap();
        private HttpMethod method = HttpMethod.GET;
        private String uri = "/webconference";
        private JsonObject session;
        private Buffer body = Buffer.buffer();

        private Exchange(Handler<HttpServerRequest> route) {
            this.route = route;
        }

        Exchange method(HttpMethod method) {
            this.method = method;
            return this;
        }

        Exchange uri(String uri) {
            this.uri = uri;
            return this;
        }

        Exchange param(String name, String value) {
            params.put(name, value);
            return this;
        }

        Exchange header(String name, String value) {
            headers.set(name, value);
            return this;
        }

        Exchange session(JsonObject session) {
            this.session = session;
            return this;
        }

        Exchange json(JsonObject body) {
            this.body = body.toBuffer();
            return header("Content-Type", "application/json");
        }

        Exchange form(String body) {
            this.body = Buffer.buffer(body);
            return header("Content-Type", "application/x-www-form-urlencoded");
        }

        Future<Reply> send() {
            current = this;
            RequestOptions options = new RequestOptions()
                    .setMethod(method)
                    .setHost("localhost")
                    .setPort(server.actualPort())
                    .setURI(uri)
                    .setIdleTimeout(IDLE_TIMEOUT_MS);
            headers.forEach(header -> options.addHeader(header.getKey(), header.getValue()));
            return client.request(options)
                    .compose(request -> request.send(body))
                    .compose(response -> response.body()
                            .map(content -> new Reply(response.statusCode(), response.headers(), content)));
        }
    }

    static final class Reply {
        private final int status;
        private final MultiMap headers;
        private final Buffer body;

        private Reply(int status, MultiMap headers, Buffer body) {
            this.status = status;
            this.headers = headers;
            this.body = body;
        }

        int status() {
            return status;
        }

        String header(String name) {
            return headers.get(name);
        }

        String text() {
            return body.toString();
        }

        JsonObject json() {
            return body.toJsonObject();
        }

        JsonArray jsonArray() {
            return body.toJsonArray();
        }
    }
}
