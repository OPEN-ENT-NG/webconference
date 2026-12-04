package fr.openent.webconference.tests;

import fr.wseduc.webutils.validation.JsonSchemaValidator;
import io.vertx.core.Vertx;
import io.vertx.core.eventbus.EventBus;
import io.vertx.core.eventbus.MessageConsumer;
import io.vertx.core.json.JsonObject;

import java.util.UUID;

/**
 * Accepts every body checked against a JSON schema, as the platform test helper does: the schemas themselves
 * are run by the validator module, which unit tests do not start. Gives the validator back its own module after.
 */
final class SchemaValidatorStub {
    private final EventBus originalEventBus;
    private final String originalAddress;
    private final MessageConsumer<JsonObject> validator;

    private SchemaValidatorStub(Vertx vertx) {
        JsonSchemaValidator shared = JsonSchemaValidator.getInstance();
        originalEventBus = Fields.get(shared, "eb");
        originalAddress = Fields.get(shared, "address");
        String address = "webconference.test.validator." + UUID.randomUUID();
        validator = vertx.eventBus().consumer(address, message -> message.reply(new JsonObject().put("status", "ok")));
        shared.setEventBus(vertx.eventBus());
        shared.setAddress(address);
    }

    static SchemaValidatorStub acceptingAll(Vertx vertx) {
        return new SchemaValidatorStub(vertx);
    }

    void restore() {
        validator.unregister();
        JsonSchemaValidator.getInstance().setEventBus(originalEventBus);
        JsonSchemaValidator.getInstance().setAddress(originalAddress);
    }
}
