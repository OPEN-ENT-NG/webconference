package fr.openent.webConference.controller;

import fr.openent.webConference.bigbluebutton.Event;
import fr.openent.webConference.service.SessionService;
import fr.openent.webConference.service.impl.DefaultSessionService;
import fr.openent.webConference.tiers.MeetingStatus;
import fr.openent.webConference.tiers.RoomProviderPool;
import fr.wseduc.rs.ApiDoc;
import fr.wseduc.rs.Get;
import fr.wseduc.rs.Post;
import fr.wseduc.webutils.security.XSSUtils;
import io.vertx.core.Future;
import io.vertx.core.http.HttpServerRequest;
import org.entcore.common.controller.ControllerHelper;

public class WebHookController extends ControllerHelper {

    private SessionService sessionService = new DefaultSessionService();

    @Post("/webhook")
    @ApiDoc("Event WebHook")
    public void webhook(HttpServerRequest request) {
        noContent(request);
        request.bodyHandler(buffer -> {
            Event evt;
            try {
                evt = new Event(XSSUtils.stripXSS(buffer.toString("UTF-8")));
            } catch (RuntimeException e) {
                log.warn("[WebConference@WebhookController] Ignored an unreadable event");
                return;
            }
            if (!evt.isMeetingEnded()) {
                return;
            }

            String meetingId = evt.getMeetingId();
            // Anyone can call this route: only BBB's own answer proves the meeting ended.
            isEndedForProvider(request, meetingId).onComplete(ended -> {
                if (ended.failed()) {
                    log.error("[WebConference@WebhookController] Failed to check the end of meeting " + meetingId, ended.cause());
                } else if (!ended.result()) {
                    log.warn("[WebConference@WebhookController] Ignored the end of meeting " + meetingId + ": unknown or still running");
                } else {
                    sessionService.end(meetingId, event -> {
                        if (event.isLeft()) log.error("[WebConference@WebhookController] Failed to end meeting");
                        else log.info("[WebConference@WebhookController] End meeting : " + meetingId);
                    });
                }
            });
        });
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
