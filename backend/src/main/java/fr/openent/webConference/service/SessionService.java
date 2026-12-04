package fr.openent.webConference.service;

import fr.wseduc.webutils.Either;
import io.vertx.core.Future;
import io.vertx.core.Handler;
import io.vertx.core.json.JsonObject;

public interface SessionService {
    void create(String sessionId, String roomId, String internalId, boolean waitingRoom, boolean streaming, Handler<Either<String, JsonObject>> handler);

    void end(String sessionId, Handler<Either<String, JsonObject>> handler);

    /** BBB tells nothing about the stream, so its state is the last one the module asked for. */
    Future<Void> setStreaming(String sessionId, boolean streaming);

    /** The id and structure of the room an open session belongs to, or null for an unknown or ended session. */
    Future<JsonObject> getRoom(String sessionId);
}
