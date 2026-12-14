package fr.openent.webConference.controller;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.core.constants.Field;
import fr.openent.webConference.helper.GuestLinkHelper;
import fr.openent.webConference.service.GuestLinkService;
import fr.openent.webConference.service.GuestLinkState;
import fr.openent.webConference.service.impl.DefaultGuestLinkService;
import fr.openent.webConference.tiers.RoomProvider;
import fr.openent.webConference.tiers.RoomProviderPool;
import fr.wseduc.rs.ApiDoc;
import fr.wseduc.rs.Get;
import fr.wseduc.rs.Post;
import fr.wseduc.webutils.I18n;
import io.vertx.core.Future;
import io.vertx.core.http.HttpServerRequest;
import io.vertx.core.json.JsonObject;
import org.entcore.common.controller.ControllerHelper;

import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import static fr.openent.webConference.helper.GuestLinkHelper.isValidToken;
import static fr.openent.webConference.helper.GuestLinkHelper.sanitizeName;

public class GuestController extends ControllerHelper {
    private static final String GUEST_PAGE_PATH = "/webconference/pub/";
    private static final String NAME_SUFFIX_KEY = "webconference.guest.suffix";
    private static final String ERROR_INVALID_NAME = "invalid-name";
    private static final String ERROR_UNAVAILABLE = "unavailable";

    private static final long STATUS_CACHE_MS = 5000;
    private static final int STATUS_CACHE_MAX_SIZE = 1000;

    private final GuestLinkService guestLinkService = new DefaultGuestLinkService();
    // Every waiting guest polls the status: the cache spares BBB one meeting check per guest and poll.
    private final Map<String, CachedState> statusCache = new ConcurrentHashMap<>();

    @Get("/pub/:token")
    @ApiDoc("Render the guest page of a room")
    public void page(HttpServerRequest request) {
        resolveAccess(request).onComplete(ar -> {
            if (ar.failed()) {
                log.error("[WebConference@GuestController::page] Failed to resolve a guest link", ar.cause());
            }
            GuestAccess access = ar.succeeded() ? ar.result() : null;
            String token = request.getParam("token");
            String error = request.getParam("error");

            JsonObject params = new JsonObject()
                    .put("lang", I18n.acceptLanguage(request))
                    .put("token", isValidToken(token) ? token : "")
                    .put("roomName", access != null && access.room != null ? access.room.getString("name") : "")
                    .put("expired", access != null && access.state == GuestLinkState.EXPIRED)
                    .put("waiting", access != null && access.state == GuestLinkState.WAITING)
                    .put("errorInvalidName", ERROR_INVALID_NAME.equals(error))
                    .put("errorUnavailable", access == null || ERROR_UNAVAILABLE.equals(error));
            setGuestHeaders(request);
            // The page is the React build of the module: its scripts, styles and images come from the
            // module only, nothing inline. The web fonts the framework styles import from Google stay
            // blocked for guests. The join form redirects to the video provider, whose host depends on the room.
            request.response().putHeader("Content-Security-Policy",
                    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self';" +
                    " connect-src 'self'; form-action 'self' https:; base-uri 'none'; frame-ancestors 'none'");
            renderView(request, params, "guest.html", null);
        });
    }

    @Get("/pub/:token/status")
    @ApiDoc("Get the state of a guest link: waiting, open or expired")
    public void status(HttpServerRequest request) {
        cachedState(request).onComplete(ar -> {
            if (ar.failed()) {
                log.error("[WebConference@GuestController::status] Failed to resolve a guest link", ar.cause());
                renderError(request);
                return;
            }
            // renderJson would replace the no-store of the guest headers.
            setGuestHeaders(request);
            request.response()
                    .putHeader("Content-Type", "application/json")
                    .end(new JsonObject().put("state", ar.result().name().toLowerCase(Locale.ROOT)).encode());
        });
    }

    // Joining always resolves the state afresh, so a stale "open" only sends the guest to a check.
    private Future<GuestLinkState> cachedState(HttpServerRequest request) {
        String token = request.getParam("token");
        if (!isValidToken(token)) {
            return resolveAccess(request).map(access -> access.state);
        }
        long now = System.currentTimeMillis();
        CachedState cached = statusCache.get(token);
        if (cached != null && now - cached.resolvedAt < STATUS_CACHE_MS) {
            return Future.succeededFuture(cached.state);
        }
        return resolveAccess(request).map(access -> {
            if (statusCache.size() >= STATUS_CACHE_MAX_SIZE) {
                statusCache.clear();
            }
            statusCache.put(token, new CachedState(access.state, now));
            return access.state;
        });
    }

    @Post("/pub/:token/join")
    @ApiDoc("Redirect a guest to the running session of the room")
    public void join(HttpServerRequest request) {
        try {
            request.setExpectMultipart(true);
        } catch (IllegalStateException e) {
            // Vert.x only decodes a form body: anything else cannot carry the guest name.
            redirectToGuestPage(request, ERROR_INVALID_NAME);
            return;
        }
        request.endHandler(v -> {
            String name = sanitizeName(request.formAttributes().get("name"));
            if (name == null) {
                redirectToGuestPage(request, ERROR_INVALID_NAME);
                return;
            }

            resolveAccess(request).onComplete(ar -> {
                if (ar.failed()) {
                    log.error("[WebConference@GuestController::join] Failed to resolve a guest link", ar.cause());
                    redirectToGuestPage(request, ERROR_UNAVAILABLE);
                    return;
                }

                GuestAccess access = ar.result();
                if (access.state != GuestLinkState.OPEN) {
                    redirectToGuestPage(request, null);
                    return;
                }

                String suffix = I18n.getInstance().translate(NAME_SUFFIX_KEY, getHost(request), I18n.acceptLanguage(request));
                String url = access.provider.getGuestRedirectURL(
                        access.room.getString(Field.GUEST_SESSION),
                        name + " (" + suffix + ")",
                        access.room.getString("attendee_pw"));
                setGuestHeaders(request);
                request.response().setStatusCode(303).putHeader("Location", url).end();
            });
        });
    }

    private Future<GuestAccess> resolveAccess(HttpServerRequest request) {
        String token = request.getParam("token");
        if (!WebConference.isGuestLinkAllowed() || !isValidToken(token)) {
            return Future.succeededFuture(GuestAccess.EXPIRED);
        }

        return guestLinkService.findRoomByToken(token).compose(room -> {
            if (room == null) {
                return Future.succeededFuture(GuestAccess.EXPIRED);
            }
            return RoomProviderPool.getSingleton().getInstanceForRoom(request, room)
                    .compose(provider -> guestLinkService.resolveState(room, provider)
                            .map(state -> new GuestAccess(state, room, provider)));
        });
    }

    private void redirectToGuestPage(HttpServerRequest request, String error) {
        String token = request.getParam("token");
        String location = GUEST_PAGE_PATH + (isValidToken(token) ? token : "invalid") + (error == null ? "" : "?error=" + error);
        setGuestHeaders(request);
        request.response().setStatusCode(303).putHeader("Location", location).end();
    }

    private static void setGuestHeaders(HttpServerRequest request) {
        request.response()
                .putHeader("Cache-Control", "no-store")
                .putHeader("Referrer-Policy", "no-referrer")
                .putHeader("X-Robots-Tag", "noindex");
    }

    private static final class CachedState {
        private final GuestLinkState state;
        private final long resolvedAt;

        private CachedState(GuestLinkState state, long resolvedAt) {
            this.state = state;
            this.resolvedAt = resolvedAt;
        }
    }

    private static final class GuestAccess {
        private static final GuestAccess EXPIRED = new GuestAccess(GuestLinkState.EXPIRED, null, null);

        private final GuestLinkState state;
        private final JsonObject room;
        private final RoomProvider provider;

        private GuestAccess(GuestLinkState state, JsonObject room, RoomProvider provider) {
            this.state = state;
            this.room = room;
            this.provider = provider;
        }
    }
}
