package fr.openent.webConference.security;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.controller.RoomController;
import fr.openent.webConference.helper.Workflow;
import fr.wseduc.webutils.http.Binding;
import io.vertx.core.Handler;
import io.vertx.core.http.HttpServerRequest;
import io.vertx.core.json.JsonArray;
import org.entcore.common.http.filter.ResourcesProvider;
import org.entcore.common.sql.Sql;
import org.entcore.common.sql.SqlResult;
import org.entcore.common.user.UserInfos;

import java.util.ArrayList;
import java.util.List;

public class RoomFilter implements ResourcesProvider {
    // The share that opens a room's meeting info, for the workflow routes that read it: entcore only
    // applies @ResourceFilter to resource actions, so they call canAccess themselves.
    public static final String MEETING_INFO_SHARED_METHOD =
            RoomController.class.getName().replaceAll("\\.", "-") + "|getMeetingInfo";

    @Override
    public void authorize(HttpServerRequest request, Binding binding, UserInfos user, Handler<Boolean> handler) {
        request.pause();
        String sharedMethod = binding.getServiceMethod().replaceAll("\\.", "-");
        canAccess(request.getParam("id"), user, sharedMethod, allowed -> {
            request.resume();
            handler.handle(allowed);
        });
    }

    public static void canAccess(String id, UserInfos user, String sharedMethod, Handler<Boolean> handler) {
        List<String> gu = new ArrayList();
        gu.add(user.getUserId());
        if (user.getGroupsIds() != null) {
            gu.addAll(user.getGroupsIds());
        }

        String query = "SELECT count(r.id) FROM " + WebConference.ROOM_TABLE + " r " +
                "LEFT JOIN " + WebConference.ROOM_SHARES_TABLE + " rs ON rs.resource_id = r.id " +
                "WHERE ((rs.member_id IN " + Sql.listPrepared(gu) + " AND rs.action = ?) OR r.owner = ?) AND r.id = ?;";
        JsonArray values = new JsonArray(gu).add(sharedMethod).add(user.getUserId()).add(Sql.parseId(id));

        Sql.getInstance().prepared(query, values, event -> {
            Long count = SqlResult.countResult(event);
            handler.handle(Workflow.hasRight(user, WebConference.CREATE_WORKFLOW) && count != null && count > 0);
        });
    }
}
