package fr.openent.webConference.service.impl;

import fr.wseduc.webutils.Either;
import io.vertx.core.Future;
import io.vertx.core.Handler;
import io.vertx.core.eventbus.EventBus;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import org.entcore.common.user.UserUtils;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Set;
import java.util.stream.Collectors;

import static fr.wseduc.webutils.Utils.handlerToAsyncHandler;
import static org.entcore.common.neo4j.Neo4jResult.validResultHandler;



public class UserService {

    private EventBus eb;

    private static final String DIRECTORY_ADDRESS = "directory";

    public UserService(EventBus eb){
        this.eb = eb;
    }

    public void getUsers(final JsonArray userIds, final JsonArray groupIds,
                         final Handler<Either<String, JsonArray>> handler) {

        JsonObject action = new JsonObject()
                .put("action", "list-users")
                .put("userIds", userIds)
                .put("groupIds", groupIds);
        eb.request(DIRECTORY_ADDRESS, action, handlerToAsyncHandler(validResultHandler(handler)));
    }

    /** The ids, among the given users and groups, of those the user can see. */
    public Future<Set<String>> filterVisibles(String userId, Collection<String> ids) {
        return UserUtils.filterFewOrGetAllVisibles(eb, userId, new JsonArray(new ArrayList<>(ids)), true)
                .map(visibles -> visibles.stream()
                        .map(visible -> ((JsonObject) visible).getString("id"))
                        .collect(Collectors.toSet()));
    }
}


