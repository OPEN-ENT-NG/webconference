package fr.openent.webConference.controller;

import fr.openent.webConference.bigbluebutton.Event;
import fr.openent.webConference.helper.Uuids;
import fr.openent.webConference.service.SessionService;
import fr.openent.webConference.service.impl.DefaultSessionService;
import fr.openent.webConference.tiers.MeetingStatus;
import fr.openent.webConference.tiers.RoomProviderPool;
import fr.wseduc.rs.ApiDoc;
import fr.wseduc.rs.Get;
import fr.wseduc.rs.Post;
import fr.wseduc.webutils.security.XSSUtils;
import io.vertx.core.Future;
import io.vertx.core.buffer.Buffer;
import io.vertx.core.http.HttpServerRequest;
import org.entcore.common.controller.ControllerHelper;

public class WebHookController extends ControllerHelper {

    private SessionService sessionService = new DefaultSessionService();

    // BBB signs its callbacks with the secret of the server that sends them, not with the one of the
    // Scalelite pool the module talks to, and the signature changed between bbb-webhooks versions:
    // the route checks the meeting against the module's open sessions, then BBB, instead.
    @Post("/webhook")
    @ApiDoc("Event WebHook")
    public void webhook(HttpServerRequest request) {
        noContent(request);
        request.bodyHandler(buffer -> {
            String meetingId = endedMeetingId(buffer);
            if (meetingId == null) {
                return;
            }
            // Anyone can call this route: only BBB's own answer proves the meeting ended.
            isEndedForProvider(request, meetingId).onComplete(ended -> {
                if (ended.failed()) {
                    log.error("[WebConference@WebhookController] Failed to check the end of meeting " + meetingId, ended.cause());
                } else if (!ended.result()) {
                    log.warn("[WebConference@WebhookController] Ignored the end of meeting " + meetingId + ": unknown, already ended or still running");
                } else {
                    sessionService.end(meetingId, event -> {
                        if (event.isLeft()) log.error("[WebConference@WebhookController] Failed to end meeting");
                        else log.info("[WebConference@WebhookController] End meeting : " + meetingId);
                    });
                }
            });
        });
    }

    // The module names its sessions with UUIDs: any other meeting is dropped before reaching the database.
    private String endedMeetingId(Buffer body) {
        try {
            Event evt = new Event(XSSUtils.stripXSS(body.toString("UTF-8")));
            if (!evt.isMeetingEnded()) {
                return null;
            }
            String meetingId = evt.getMeetingId();
            return Uuids.isUuid(meetingId) ? meetingId : null;
        } catch (RuntimeException e) {
            log.warn("[WebConference@WebhookController] Ignored an unreadable event");
            return null;
        }
    }

    private Future<Boolean> isEndedForProvider(HttpServerRequest request, String meetingId) {
        return sessionService.getRoom(meetingId).compose(room -> room == null
                ? Future.succeededFuture(false)
                : RoomProviderPool.getSingleton().getInstanceForRoom(request, room)
                        .compose(provider -> provider.getMeetingStatus(meetingId))
                        .map(status -> status == MeetingStatus.ENDED));
    }

    @Get("/Webhook")
    public void getWebHook(HttpServerRequest request) {
        noContent(request);
    }
}
