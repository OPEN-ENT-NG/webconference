package fr.openent.webConference.service.impl;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.core.constants.Field;
import fr.openent.webConference.service.GuestLinkService;
import fr.openent.webConference.service.GuestLinkState;
import fr.openent.webConference.tiers.MeetingStatus;
import fr.openent.webConference.tiers.RoomProvider;
import io.vertx.core.Future;
import io.vertx.core.Promise;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import org.entcore.common.sql.Sql;
import org.entcore.common.sql.SqlResult;

import static fr.openent.webConference.helper.GuestLinkHelper.generateToken;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class DefaultGuestLinkService implements GuestLinkService {
    private static final String LINK_COLUMNS = "id, active_session, guest_link_enabled, guest_token, guest_session";

    @Override
    public Future<Boolean> bindToSession(String roomId, String sessionId) {
        // BBB fixes the guest policy when it creates the meeting: only a session created with the
        // waiting room makes guests wait for a moderator.
        // A link still bound to an older session missed its renewal: it must not open the new session.
        String query = "UPDATE " + WebConference.ROOM_TABLE +
                " SET guest_token = CASE WHEN guest_session IS NULL OR guest_session = ? THEN guest_token ELSE ? END," +
                " guest_session = ?" +
                " WHERE id = ? AND guest_link_enabled = TRUE AND guest_token IS NOT NULL" +
                " AND EXISTS (SELECT 1 FROM " + WebConference.SESSION_TABLE + " WHERE id = ? AND waiting_room = TRUE)" +
                " RETURNING id;";
        JsonArray params = new JsonArray().add(sessionId).add(generateToken()).add(sessionId).add(roomId).add(sessionId);

        Promise<Boolean> promise = Promise.promise();
        Sql.getInstance().prepared(query, params, SqlResult.validResultHandler(result -> {
            if (result.isLeft()) {
                promise.fail(result.left().getValue());
            } else {
                promise.complete(!result.right().getValue().isEmpty());
            }
        }));
        return promise.future();
    }

    @Override
    public Future<Boolean> bindToRunningSession(JsonObject room, RoomProvider provider) {
        String activeSession = room.getString(Field.ACTIVE_SESSION);
        if (!room.getBoolean(Field.GUEST_LINK_ENABLED, false) || room.getString(Field.GUEST_SESSION) != null || activeSession == null) {
            return Future.succeededFuture(false);
        }
        // A session nobody joined yet is still the one guests will join.
        return provider.getMeetingStatus(activeSession)
                .compose(status -> status == MeetingStatus.ENDED
                        ? Future.succeededFuture(false)
                        : bindToSession(room.getString("id"), activeSession));
    }

    @Override
    public Future<Void> renewForEndedSession(String sessionId) {
        String query = "UPDATE " + WebConference.ROOM_TABLE +
                " SET guest_token = ?, guest_session = NULL" +
                " WHERE guest_session = ?;";
        JsonArray params = new JsonArray().add(generateToken()).add(sessionId);
        return executeUpdate(query, params);
    }

    @Override
    public Future<Void> renewIfEnded(String roomId, String sessionId, RoomProvider provider) {
        return isBoundTo(roomId, sessionId).compose(bound -> {
            if (!bound) {
                return Future.succeededFuture();
            }
            return provider.getMeetingStatus(sessionId)
                    .compose(status -> status == MeetingStatus.ENDED
                            ? renewForEndedSession(sessionId)
                            : Future.<Void>succeededFuture());
        });
    }

    @Override
    public Future<JsonObject> findRoomByToken(String token) {
        Promise<JsonObject> promise = Promise.promise();
        String query = "SELECT id, name, structure, attendee_pw, active_session, guest_session FROM " + WebConference.ROOM_TABLE +
                " WHERE guest_token = ? AND guest_link_enabled = TRUE;";
        Sql.getInstance().prepared(query, new JsonArray().add(token), SqlResult.validResultHandler(result -> {
            if (result.isLeft()) {
                promise.fail(result.left().getValue());
            } else {
                JsonArray rooms = result.right().getValue();
                promise.complete(rooms.isEmpty() ? null : rooms.getJsonObject(0));
            }
        }));
        return promise.future();
    }

    @Override
    public Future<GuestLinkState> resolveState(JsonObject room, RoomProvider provider) {
        String boundSession = room.getString(Field.GUEST_SESSION);
        if (boundSession == null) {
            return Future.succeededFuture(GuestLinkState.WAITING);
        }
        if (!boundSession.equals(room.getString(Field.ACTIVE_SESSION))) {
            return expire(boundSession);
        }
        return provider.getMeetingStatus(boundSession).compose(status -> {
            if (status == MeetingStatus.RUNNING) {
                return Future.succeededFuture(GuestLinkState.OPEN);
            }
            if (status == MeetingStatus.NOT_RUNNING) {
                return Future.succeededFuture(GuestLinkState.WAITING);
            }
            return expire(boundSession);
        });
    }

    @Override
    public Future<JsonObject> setEnabled(String roomId, boolean enabled) {
        String query = enabled
                ? "UPDATE " + WebConference.ROOM_TABLE + " SET guest_link_enabled = TRUE, guest_token = COALESCE(guest_token, ?) WHERE id = ? RETURNING " + LINK_COLUMNS + ";"
                : "UPDATE " + WebConference.ROOM_TABLE + " SET guest_link_enabled = FALSE, guest_token = NULL, guest_session = NULL WHERE id = ? RETURNING " + LINK_COLUMNS + ";";
        JsonArray params = enabled ? new JsonArray().add(generateToken()).add(roomId) : new JsonArray().add(roomId);

        Promise<JsonObject> promise = Promise.promise();
        Sql.getInstance().prepared(query, params, SqlResult.validUniqueResultHandler(result -> {
            if (result.isLeft()) {
                promise.fail(result.left().getValue());
            } else {
                promise.complete(result.right().getValue());
            }
        }));
        return promise.future();
    }

    @Override
    public Future<JsonObject> regenerate(String roomId) {
        String query = "UPDATE " + WebConference.ROOM_TABLE + " SET guest_token = ?" +
                " WHERE id = ? AND guest_link_enabled = TRUE" +
                " RETURNING id, guest_token, guest_session;";
        JsonArray params = new JsonArray().add(generateToken()).add(roomId);

        Promise<JsonObject> promise = Promise.promise();
        Sql.getInstance().prepared(query, params, SqlResult.validResultHandler(result -> {
            if (result.isLeft()) {
                promise.fail(result.left().getValue());
            } else {
                JsonArray rooms = result.right().getValue();
                promise.complete(rooms.isEmpty() ? null : rooms.getJsonObject(0));
            }
        }));
        return promise.future();
    }

    @Override
    public Future<Map<String, JsonObject>> findLinks(List<String> roomIds) {
        if (roomIds.isEmpty()) {
            return Future.succeededFuture(new HashMap<>());
        }
        String query = "SELECT id, guest_token, guest_session FROM " + WebConference.ROOM_TABLE +
                " WHERE id IN " + Sql.listPrepared(roomIds) + " AND guest_link_enabled = TRUE AND guest_token IS NOT NULL;";

        Promise<Map<String, JsonObject>> promise = Promise.promise();
        Sql.getInstance().prepared(query, new JsonArray(new ArrayList<>(roomIds)), SqlResult.validResultHandler(result -> {
            if (result.isLeft()) {
                promise.fail(result.left().getValue());
                return;
            }
            Map<String, JsonObject> links = new HashMap<>();
            JsonArray rows = result.right().getValue();
            for (int i = 0; i < rows.size(); i++) {
                links.put(rows.getJsonObject(i).getString("id"), rows.getJsonObject(i));
            }
            promise.complete(links);
        }));
        return promise.future();
    }

    private Future<GuestLinkState> expire(String endedSession) {
        return renewForEndedSession(endedSession).map(GuestLinkState.EXPIRED);
    }

    private Future<Boolean> isBoundTo(String roomId, String sessionId) {
        Promise<Boolean> promise = Promise.promise();
        String query = "SELECT 1 FROM " + WebConference.ROOM_TABLE + " WHERE id = ? AND guest_session = ?;";
        JsonArray params = new JsonArray().add(roomId).add(sessionId);
        Sql.getInstance().prepared(query, params, SqlResult.validResultHandler(result -> {
            if (result.isLeft()) {
                promise.fail(result.left().getValue());
            } else {
                promise.complete(!result.right().getValue().isEmpty());
            }
        }));
        return promise.future();
    }

    private Future<Void> executeUpdate(String query, JsonArray params) {
        Promise<Void> promise = Promise.promise();
        Sql.getInstance().prepared(query, params, SqlResult.validRowsResultHandler(result -> {
            if (result.isLeft()) {
                promise.fail(result.left().getValue());
            } else {
                promise.complete();
            }
        }));
        return promise.future();
    }
}
