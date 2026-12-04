package fr.openent.webconference.tests;

import io.vertx.core.Vertx;
import io.vertx.core.eventbus.EventBus;
import io.vertx.core.eventbus.MessageConsumer;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import org.entcore.common.sql.Sql;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Function;

/**
 * Stands in for the SQL persistor behind the shared Sql client: it records the statements and answers
 * what the test chose, then gives the client back its own persistor.
 */
final class SqlStub {
    private final EventBus originalEventBus;
    private final String originalAddress;
    private final MessageConsumer<JsonObject> persistor;
    private final List<JsonObject> statements = new CopyOnWriteArrayList<>();

    private SqlStub(Vertx vertx, Function<JsonObject, JsonObject> answer) {
        originalEventBus = Fields.get(Sql.getInstance(), "eb");
        originalAddress = Fields.get(Sql.getInstance(), "address");
        String address = "webconference.test.sql." + UUID.randomUUID();
        persistor = vertx.eventBus().consumer(address, message -> {
            statements.add(message.body());
            message.reply(answer.apply(message.body()));
        });
        Sql.getInstance().init(vertx.eventBus(), address);
    }

    static SqlStub answering(Vertx vertx, Function<JsonObject, JsonObject> answer) {
        return new SqlStub(vertx, answer);
    }

    /** The persistor answer to a count query. */
    static JsonObject count(long count) {
        return new JsonObject().put("status", "ok")
                .put("fields", new JsonArray().add("count"))
                .put("results", new JsonArray().add(new JsonArray().add(count)));
    }

    static JsonObject error(String message) {
        return new JsonObject().put("status", "error").put("message", message);
    }

    List<JsonObject> statements() {
        return statements;
    }

    void restore() {
        persistor.unregister();
        Sql.getInstance().init(originalEventBus, originalAddress);
    }
}
