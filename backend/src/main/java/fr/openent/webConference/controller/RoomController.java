package fr.openent.webConference.controller;

import fr.openent.webConference.WebConference;
import fr.openent.webConference.bigbluebutton.ErrorCode;
import fr.openent.webConference.core.constants.Field;
import fr.openent.webConference.event.Event;
import fr.openent.webConference.helper.RoomSettingsValidator;
import fr.openent.webConference.helper.Uuids;
import fr.openent.webConference.helper.Workflow;
import fr.openent.webConference.security.RoomFilter;
import fr.openent.webConference.service.GuestLinkService;
import fr.openent.webConference.service.RoomService;
import fr.openent.webConference.service.SessionService;
import fr.openent.webConference.service.StructureService;
import fr.openent.webConference.service.impl.DefaultGuestLinkService;
import fr.openent.webConference.service.impl.DefaultRoomService;
import fr.openent.webConference.service.impl.DefaultSessionService;
import fr.openent.webConference.service.impl.DefaultStructureService;
import fr.openent.webConference.service.impl.UserService;
import fr.openent.webConference.tiers.MeetingStatus;
import fr.openent.webConference.tiers.RoomProvider;
import fr.openent.webConference.tiers.RoomProviderPool;
import fr.wseduc.rs.*;
import fr.wseduc.security.ActionType;
import fr.wseduc.security.SecuredAction;
import fr.wseduc.webutils.Either;
import fr.wseduc.webutils.I18n;
import fr.wseduc.webutils.http.Renders;
import fr.wseduc.webutils.request.RequestUtils;
import fr.wseduc.webutils.security.XSSUtils;
import io.vertx.core.*;
import io.vertx.core.eventbus.EventBus;
import io.vertx.core.eventbus.Message;
import io.vertx.core.http.HttpServerRequest;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import org.entcore.common.controller.ControllerHelper;
import org.entcore.common.events.EventHelper;
import org.entcore.common.events.EventStore;
import org.entcore.common.http.filter.ResourceFilter;
import org.entcore.common.user.UserInfos;
import org.entcore.common.user.UserUtils;

import java.util.*;

import static org.entcore.common.http.response.DefaultResponseHandler.arrayResponseHandler;
import static org.entcore.common.http.response.DefaultResponseHandler.defaultResponseHandler;

public class RoomController extends ControllerHelper {
    static final String RESOURCE_NAME = "room";
    private static final String ROOM_MODULE = "WebConference-Room";
    // Counts the ids sent: a group counts as one invitee, whatever its size.
    private static final int DEFAULT_MAX_INVITEES = 500;
    private EventBus eb;
    private RoomService roomService;
    private SessionService sessionService = new DefaultSessionService();
    private final GuestLinkService guestLinkService = new DefaultGuestLinkService();
    private StructureService structureService = new DefaultStructureService();
    private UserService userService;
    private EventStore eventStore;
    private final EventHelper eventHelper;

    public RoomController(EventBus eb, EventStore eventStore) {
        this.eb = eb;
        this.eventStore = eventStore;
        this.roomService = new DefaultRoomService();
        this.eventHelper = new EventHelper(eventStore);
        this.userService = new UserService(eb);
    }

    @SecuredAction(value = WebConference.CONTRIB_SHARING_RIGHT, type = ActionType.RESOURCE)
    public void initContribSharingRight(final HttpServerRequest request) {
    }

    @SecuredAction(value = WebConference.MANAGER_SHARING_RIGHT, type = ActionType.RESOURCE)
    public void initManagerSharingRight(final HttpServerRequest request) {
    }

    // Declares the workflow right only: creating, enabling and regenerating a guest link check it themselves.
    @SecuredAction(WebConference.GUEST_LINK_WORKFLOW)
    public void initGuestLinkRight(final HttpServerRequest request) {
    }

    @Get("/rooms")
    @SecuredAction(value = "", type = ActionType.AUTHENTICATED)
    public void list(HttpServerRequest request) {
        UserUtils.getUserInfos(eb, request, user -> {
            if (user == null) {
                log.error("User not found in session.");
                Renders.unauthorized(request);
                return;
            }

            final List<String> groupsAndUserIds = new ArrayList<>();
            groupsAndUserIds.add(user.getUserId());
            if (user.getGroupsIds() != null) {
                groupsAndUserIds.addAll(user.getGroupsIds());
            }

            roomService.list(groupsAndUserIds, user, event -> {
                if (event.isLeft()) {
                    renderError(request);
                    return;
                }

                JsonArray rooms = event.right().getValue();
                refreshActiveSessions(request, user, rooms)
                        .compose(v -> managedRoomIds(groupsAndUserIds))
                        .compose(managedIds -> exposeManagerFields(request, rooms, user, managedIds))
                        .onSuccess(v -> renderJson(request, rooms))
                        .onFailure(err -> {
                            log.error("[WebConference@list] Failed to list rooms", err);
                            renderError(request);
                        });
            });
        });
    }

    // The list stays available when the video provider cannot answer: a room then keeps its stored session.
    private Future<Void> refreshActiveSessions(HttpServerRequest request, UserInfos user, JsonArray rooms) {
        if (!hasActiveSession(rooms)) {
            return Future.succeededFuture();
        }
        return RoomProviderPool.getSingleton().getInstance(request, user)
                .compose(instance -> {
                    List<Future<Void>> checks = new ArrayList<>();
                    for (int i = 0; i < rooms.size(); i++) {
                        JsonObject room = rooms.getJsonObject(i);
                        String activeSession = room.getString(Field.ACTIVE_SESSION);
                        if (activeSession != null) {
                            checks.add(refreshActiveSession(room, activeSession, instance).recover(err -> {
                                log.error("[WebConference@list] Failed to check the session of room " + room.getString("id"), err);
                                return Future.succeededFuture();
                            }));
                        }
                    }
                    return Future.all(checks).<Void>mapEmpty();
                })
                .recover(err -> {
                    log.error("[WebConference@list] No video provider to check the active sessions", err);
                    return Future.succeededFuture();
                });
    }

    private boolean hasActiveSession(JsonArray rooms) {
        for (int i = 0; i < rooms.size(); i++) {
            if (rooms.getJsonObject(i).getString(Field.ACTIVE_SESSION) != null) {
                return true;
            }
        }
        return false;
    }

    private Future<Void> refreshActiveSession(JsonObject room, String activeSession, RoomProvider instance) {
        Promise<Boolean> running = Promise.promise();
        instance.isMeetingRunning(activeSession, evt -> {
            if (evt.isLeft()) {
                running.fail(evt.left().getValue());
            } else {
                running.complete(evt.right().getValue());
            }
        });

        return running.future().compose(isRunning -> {
            if (isRunning) {
                return Future.succeededFuture();
            }
            room.remove(Field.ACTIVE_SESSION);
            room.put("streaming_active", false);
            if (!room.getBoolean(Field.GUEST_LINK_ENABLED, false)) {
                return Future.succeededFuture();
            }
            return guestLinkService.renewIfEnded(room.getString("id"), activeSession, instance)
                    .recover(err -> {
                        log.error("[WebConference@list] Failed to renew guest link of room " + room.getString("id"), err);
                        return Future.succeededFuture();
                    });
        });
    }

    // The streaming key and the guest link only go to the users who manage the room.
    private Future<Void> exposeManagerFields(HttpServerRequest request, JsonArray rooms, UserInfos user, Set<String> managedIds) {
        List<String> linkRoomIds = new ArrayList<>();
        for (int i = 0; i < rooms.size(); i++) {
            JsonObject room = rooms.getJsonObject(i);
            boolean canManage = user.getUserId().equals(room.getString("owner_id")) || managedIds.contains(room.getString("id"));
            if (!canManage) {
                room.remove(Field.STREAMING_KEY);
            } else if (WebConference.isGuestLinkAllowed() && room.getBoolean(Field.GUEST_LINK_ENABLED, false)) {
                linkRoomIds.add(room.getString("id"));
            }
        }

        return guestLinkService.findLinks(linkRoomIds).compose(links -> {
            for (int i = 0; i < rooms.size(); i++) {
                JsonObject room = rooms.getJsonObject(i);
                JsonObject link = links.get(room.getString("id"));
                if (link != null) {
                    putGuestLink(request, room, link.getString(Field.GUEST_TOKEN), link.getString(Field.GUEST_SESSION));
                }
            }
            return Future.succeededFuture();
        });
    }

    private Future<Set<String>> managedRoomIds(List<String> groupsAndUserIds) {
        Promise<Set<String>> promise = Promise.promise();
        roomService.getAllMyRoomRights(groupsAndUserIds, rights -> {
            if (rights.isLeft()) {
                promise.fail(rights.left().getValue());
                return;
            }
            Set<String> roomIds = new HashSet<>();
            for (int i = 0; i < rights.right().getValue().size(); i++) {
                JsonObject right = rights.right().getValue().getJsonObject(i);
                if (WebConference.MANAGER_SHARING_BEHAVIOUR.equals(right.getString("action"))) {
                    roomIds.add(right.getString("resource_id"));
                }
            }
            promise.complete(roomIds);
        });
        return promise.future();
    }

    private static void putGuestLink(HttpServerRequest request, JsonObject room, String token, String boundSession) {
        room.put("guest_link", getScheme(request) + "://" + getHost(request) + "/webconference/pub/" + token)
                .put("guest_link_state", boundSession == null ? "next" : "current");
    }

    // The raw token never leaves the server: managers get the full link, the others nothing.
    private static JsonObject exposeGuestLink(HttpServerRequest request, JsonObject room) {
        String token = (String) room.remove(Field.GUEST_TOKEN);
        String boundSession = (String) room.remove(Field.GUEST_SESSION);
        if (token != null && WebConference.isGuestLinkAllowed()) {
            putGuestLink(request, room, token, boundSession);
        }
        return room;
    }

    @Get("/rooms/:id")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.CONTRIB_SHARING_RIGHT, type = ActionType.RESOURCE)
    @ApiDoc("Get given room")
    public void get(HttpServerRequest request) {
        String id = request.getParam("id");
        roomService.get(id, result -> {
            if (result.isRight()) {
                JsonObject room = result.right().getValue();
                room.remove(Field.GUEST_TOKEN);
                room.remove(Field.GUEST_SESSION);
                room.remove(Field.STREAMING_KEY);
                room.remove("moderator_pw");
                room.remove("attendee_pw");
            }
            defaultResponseHandler(request).handle(result);
        });
    }

    @Post("/rooms/:id/guest-link")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.MANAGER_SHARING_RIGHT, type = ActionType.RESOURCE)
    @ApiDoc("Replace the guest link of a room: the previous link stops working at once")
    public void regenerateGuestLink(HttpServerRequest request) {
        String id = request.getParam("id");
        UserUtils.getUserInfos(eb, request, user -> {
            if (user == null || !canManageGuestLink(user)) {
                forbidden(request);
                return;
            }
            replaceGuestLink(request, id);
        });
    }

    // The platform has to allow public links, and the user to hold the workflow right to give them out.
    private static boolean canManageGuestLink(UserInfos user) {
        return WebConference.isGuestLinkAllowed() && Workflow.hasRight(user, WebConference.GUEST_LINK_WORKFLOW);
    }

    private void replaceGuestLink(HttpServerRequest request, String id) {
        guestLinkService.regenerate(id).onComplete(ar -> {
            if (ar.failed()) {
                log.error("[WebConference@regenerateGuestLink] Failed to regenerate guest link of room " + id, ar.cause());
                renderError(request);
                return;
            }
            if (ar.result() == null) {
                notFound(request);
                return;
            }
            renderJson(request, exposeGuestLink(request, ar.result()));
        });
    }

    @Post("/rooms/:isPublic")
    @SecuredAction(WebConference.CREATE_WORKFLOW)
    @ApiDoc("Create a room")
    public void create(HttpServerRequest request) {
        boolean isPublic = Boolean.parseBoolean(request.getParam("isPublic"));
        String referer = request.headers().contains("referer") ? request.getHeader("referer") : getScheme(request) + "://" + getHost(request) + "/webconference";
        final Handler<Either<String, JsonObject>> handler = eventHelper.onCreateResource(request, RESOURCE_NAME, defaultResponseHandler(request));
        RequestUtils.bodyToJson(request, pathPrefix + "room", room -> {
            UserUtils.getUserInfos(eb, request, user -> {
                String name = room.getString(Field.NAME, "").trim();
                if (name.isEmpty()) {
                    log.error("[WebConference@RoomController::create] Room name is empty");
                    handler.handle(new Either.Left<>("[WebConference@RoomController::create] Room name is empty"));
                    return;
                }
                room.put(Field.NAME, name);
                String invalidSetting = RoomSettingsValidator.validate(room, user, null);
                if (invalidSetting != null) {
                    log.error("[WebConference@RoomController::create] Invalid room settings: " + invalidSetting);
                    handler.handle(new Either.Left<>(invalidSetting));
                    return;
                }
                boolean guestLinkEnabled = isPublic && canManageGuestLink(user);
                roomService.create(referer, room, user, guestLinkEnabled, created -> handler.handle(created.isRight()
                        ? new Either.Right<String, JsonObject>(exposeGuestLink(request, created.right().getValue()))
                        : created));
            });
        });
    }

    @Put("/rooms/:id/:isPublic")
    @SecuredAction(value = WebConference.MANAGER_SHARING_RIGHT, type = ActionType.RESOURCE)
    @ResourceFilter(RoomFilter.class)
    @ApiDoc("Upate given room")
    public void update(HttpServerRequest request) {
        String id = request.getParam("id");
        boolean guestLinkEnabled = Boolean.parseBoolean(request.getParam("isPublic"));
        Handler<Either<String, JsonObject>> handler = defaultResponseHandler(request);
        RequestUtils.bodyToJson(request, pathPrefix + "room", room -> {
            String name = room.getString(Field.NAME, "").trim();
            if (name.isEmpty()) {
                log.error("[WebConference@RoomController::update] Room name is empty");
                handler.handle(new Either.Left<>("[WebConference@RoomController::update] Room name is empty"));
                return;
            }
            room.put(Field.NAME, name);
            UserUtils.getUserInfos(eb, request, user -> roomService.get(id, current -> {
                if (current.isLeft()) {
                    handler.handle(current);
                    return;
                }
                String invalidSetting = RoomSettingsValidator.validate(room, user, current.right().getValue());
                if (invalidSetting != null) {
                    log.error("[WebConference@RoomController::update] Invalid settings for room " + id + ": " + invalidSetting);
                    handler.handle(new Either.Left<>(invalidSetting));
                    return;
                }
                saveSettings(request, id, room, guestLinkEnabled, canManageGuestLink(user), handler);
            }));
        });
    }

    private void saveSettings(HttpServerRequest request, String id, JsonObject room, boolean guestLinkEnabled,
                              boolean canManageGuestLink, Handler<Either<String, JsonObject>> handler) {
        roomService.updateSettings(id, room, updated -> {
            if (updated.isLeft()) {
                handler.handle(updated);
                return;
            }
            JsonObject saved = updated.right().getValue();
            // Without the platform flag or the guest link right, the link is left as it is: the flag may come back,
            // and a manager without the right still edits the rest of the room.
            if (!canManageGuestLink) {
                handler.handle(new Either.Right<>(exposeGuestLink(request, saved)));
                return;
            }
            updateGuestLink(request, id, guestLinkEnabled)
                    .onSuccess(link -> handler.handle(new Either.Right<>(exposeGuestLink(request, saved.mergeIn(link)))))
                    .onFailure(err -> {
                        log.error("[WebConference@RoomController::update] Failed to update guest link of room " + id, err);
                        handler.handle(new Either.Left<>(err.getMessage()));
                    });
        });
    }

    // Enabling the link during a session makes it valid for that session right away, when the session
    // was created with the waiting room; otherwise the link opens the next session.
    private Future<JsonObject> updateGuestLink(HttpServerRequest request, String roomId, boolean enabled) {
        return guestLinkService.setEnabled(roomId, enabled).compose(link -> {
            String activeSession = link.getString(Field.ACTIVE_SESSION);
            if (activeSession == null) {
                return Future.succeededFuture(link);
            }
            return RoomProviderPool.getSingleton().getInstance(request)
                    .compose(provider -> guestLinkService.bindToRunningSession(link, provider))
                    .map(bound -> bound ? link.put(Field.GUEST_SESSION, activeSession) : link)
                    .recover(err -> {
                        log.error("[WebConference@RoomController::update] Failed to bind guest link of room " + roomId + " to its session", err);
                        return Future.succeededFuture(link);
                    });
        });
    }

    @Delete("/rooms/:id")
    @SecuredAction(value = WebConference.MANAGER_SHARING_RIGHT, type = ActionType.RESOURCE)
    @ResourceFilter(RoomFilter.class)
    @ApiDoc("Delete given room")
    public void delete(HttpServerRequest request) {
        String id = request.getParam("id");
        roomService.delete(id, defaultResponseHandler(request));
    }

    // Stream settings saved before the stream rules are checked again here: BigBlueButton would push the
    // meeting to that address, so a room that does not meet them starts without streaming.
    private String streamUrl(JsonObject room) {
        if (!Boolean.TRUE.equals(room.getBoolean(Field.ALLOW_STREAMING))) {
            return null;
        }
        String link = room.getString(Field.STREAMING_LINK);
        String key = room.getString(Field.STREAMING_KEY);
        if (!RoomSettingsValidator.isAllowedStream(link, key)) {
            log.warn("[WebConference@joinAsModerator] Room " + room.getString("id") + " starts without streaming: its stream settings are not allowed");
            return null;
        }
        return link + "/" + key;
    }

    private void joinAsModerator(JsonObject room, UserInfos user, String locale, final RoomProvider instance, Handler<Either<String, String>> handler) {
        if (room.getString("uai") == null && room.getString("structure") == null) {
            roomService.setStructure(room.getString("id"), user.getStructures().isEmpty() ? "" : user.getStructures().get(0), evt -> {
                if (evt.isLeft()) {
                    log.error("[WebConference@joinAsModerator] Failed to set structure session", evt.left().getValue());
                    handler.handle(new Either.Left<>(evt.left().getValue()));
                } else {
                    joinAsModerator(evt.right().getValue(), user, locale, instance, handler);
                }
            });
            return;
        }

        String activeSession = room.getString(Field.ACTIVE_SESSION);
        if (activeSession != null) {
            // A meeting nobody joined yet is not running for BBB but still open: moderators starting
            // together must land in it rather than each create their own session.
            instance.getMeetingStatus(activeSession).onComplete(status -> {
                if (status.failed()) {
                    handler.handle(new Either.Left<>(status.cause().getMessage()));
                } else if (status.result() != MeetingStatus.ENDED) {
                    handler.handle(new Either.Right<>(instance.getRedirectURL(activeSession, user.getUsername(), room.getString("moderator_pw"))));
                } else {
                    room.remove(Field.ACTIVE_SESSION);
                    joinAsModerator(room, user, locale, instance, handler);
                }
            });
        } else {
            String sessionId = UUID.randomUUID().toString();
            String urlStream = streamUrl(room);
            boolean waitingRoom = Boolean.TRUE.equals(room.getBoolean(Field.ALLOW_WAITING_ROOM)) || room.getBoolean(Field.GUEST_LINK_ENABLED, false);
            instance.create(room.getString("name"), sessionId, room.getString("id"), room.getString("moderator_pw"), room.getString("attendee_pw"), room.getString("uai", ""), locale, waitingRoom, urlStream, creationEvent -> {
                if (creationEvent.isLeft()) {
                    log.error("[WebConference@joinAsModerator] Failed to join room. Session creation failed.");
                    handler.handle(new Either.Left<>(creationEvent.left().getValue()));
                    return;
                }

                String internalId = creationEvent.right().getValue();
                // A meeting created with a stream URL starts streaming with it.
                sessionService.create(sessionId, room.getString("id"), internalId, waitingRoom, urlStream != null, createSessionEvent -> {
                    if (createSessionEvent.isLeft()) {
                        log.error("[WebConference@joinAsModerator] Failed to save session.");
                        handler.handle(new Either.Left<>(createSessionEvent.left().getValue()));
                        return;
                    }

                    // The moderator gets in even if the link could not be bound: guests then wait for the next session.
                    Future<Boolean> guestLinkBound = room.getBoolean(Field.GUEST_LINK_ENABLED, false)
                            ? guestLinkService.bindToSession(room.getString("id"), sessionId).recover(err -> {
                                log.error("[WebConference@joinAsModerator] Failed to bind guest link to session " + sessionId, err);
                                return Future.succeededFuture(false);
                            })
                            : Future.succeededFuture(false);

                    guestLinkBound.onComplete(ignored -> {
                        room.put("opener", user.getUsername());
                        roomService.update(room.getString("id"), room, updateRoomEvent -> {
                            if (updateRoomEvent.isLeft()) {
                                log.error("[WebConference@joinAsModerator] Failed to update room opener for room : " + room.getString("id"));
                                handler.handle(new Either.Left<>(updateRoomEvent.left().getValue()));
                                return;
                            }

                            handler.handle(new Either.Right<>(instance.getRedirectURL(sessionId, user.getUsername(), room.getString("moderator_pw"))));
                            if (Boolean.TRUE.equals(config.getBoolean("enable-old-events", true))) {
                                eventStore.createAndStoreEvent(Event.ROOM_CREATION.name(), user);
                            }
                            eventStore.createAndStoreEvent(Event.CREATE.name(), user, new JsonObject().put("resource-type", ROOM_MODULE).put("override-module", ROOM_MODULE));
                        });
                    });
                });
            });
        }
    }

    private void joinAsAttendee(JsonObject room, UserInfos user, String locale, final RoomProvider instance, Handler<Either<String, String>> handler) {
        String activeSessionId = room.getString("active_session");
        if (activeSessionId != null) {
            instance.isMeetingRunning(activeSessionId, evt -> {
                if (evt.isLeft()) handler.handle(new Either.Left<>(evt.left().getValue()));
                else {
                    Boolean isRunning = evt.right().getValue();
                    if (isRunning) {
                        String url = instance.getRedirectURL(activeSessionId, user.getUsername(), room.getString("attendee_pw"));
                        instance.join(url, canJoinEvent -> {
                            if (canJoinEvent.isLeft()) {
                                log.error("[WebConference@joinAsAttendee] Meeting joining checking failed.");
                                handler.handle(new Either.Left<>(canJoinEvent.left().getValue()));
                                return;
                            }

                            handler.handle(new Either.Right<>(url));
                        });
                    } else {
                        room.remove("active_session");
                        joinAsAttendee(room, user, locale, instance, handler);
                    }
                }
            });
        } else {
            handler.handle(new Either.Right<>(""));
        }
    }

    // The links already shared point here. Joining opens a session and sets its opener, so it only
    // happens through the POST of the join page: a forged image or link cannot make a manager open the room.
    @Get("/rooms/:id/join")
    @SecuredAction(value = "", type = ActionType.AUTHENTICATED)
    @ApiDoc("Open the page that joins the given room")
    public void joinPage(HttpServerRequest request) {
        String id = request.getParam("id");
        if (!Uuids.isUuid(id)) {
            notFound(request);
            return;
        }
        redirect(request, pathPrefix + "/join/" + id);
    }

    @Post("/rooms/:id/join")
    @SecuredAction(value = "", type = ActionType.AUTHENTICATED)
    @ApiDoc("Join given room: answers the address to open, the meeting or a page of the join window")
    public void join(HttpServerRequest request) {
        String id = request.getParam("id");
        UserUtils.getUserInfos(eb, request, user -> roomService.get(id, event -> {
            if (event.isLeft()) {
                renderError(request);
                return;
            }
            JsonObject room = event.right().getValue();
            if (room.isEmpty()) {
                notFound(request);
                return;
            }
            RoomProviderPool.getSingleton().getInstance(request, user).onComplete(ar -> {
                RoomProvider instance = ar.result();
                if (instance == null) {
                    log.error("[WebConference@join] Failed to get a video provider instance.", ar.cause());
                    renderError(request);
                    return;
                }

                Handler<Either<String, String>> joiningHandler = evt -> {
                    if (evt.isLeft()) {
                        log.error("[WebConference@BigBlueButton] Failed to join room", evt.left().getValue());
                        ErrorCode code = ErrorCode.get(evt.left().getValue());
                        if (code == null) {
                            renderError(request);
                        } else {
                            renderJoinUrl(request, joinPagePath(room.getString("id"), "error/" + code.code()));
                        }
                    } else {
                        String redirect = evt.right().getValue();
                        if (!"".equals(redirect)) {
                            renderJoinUrl(request, redirect);
                            if (Boolean.TRUE.equals(config.getBoolean("enable-old-events", true))) {
                                eventStore.createAndStoreEvent(Event.ROOM_ACCESS.name(), user);
                            }
                            eventStore.createAndStoreEvent(Event.ACCESS.name(), request, new JsonObject().put("override-module", ROOM_MODULE));
                        } else {
                            renderJoinUrl(request, joinPagePath(room.getString("id"), "waiting"));
                        }
                    }
                };

                String roomId = room.getString("id");
                roomService.getUsersShared(roomId, usersShared -> {
                    if (usersShared.isLeft()) {
                        log.error("[WebConference@join] Failed to get users with shared rights on room " + roomId);
                        renderError(request);
                        return;
                    }

                    JsonArray authorizedUsers = new JsonArray();
                    for (int i = 0; i < usersShared.right().getValue().size(); i++) {
                        authorizedUsers.add(usersShared.right().getValue().getJsonObject(i).getString("member_id"));
                    }

                    userService.getUsers(authorizedUsers, authorizedUsers, userEvent -> {
                        if (userEvent.isLeft()) {
                            log.error("[WebConference@join] Failed to get the users the room " + roomId + " is shared with", userEvent.left().getValue());
                            renderError(request);
                            return;
                        }
                        String userId = user.getUserId();
                        JsonArray usersJson = userEvent.right().getValue(); //get all users able to access and modify conference room
                        JsonArray users = new JsonArray();

                        for (int i = 0; i < usersJson.size(); ++i) {
                            JsonObject userEach = usersJson.getJsonObject(i); // seperate each user into a JsonObject
                            String idUser = userEach.getString("id"); // get their id and transform into string
                            users.add(idUser);
                        }

                        if (userId.equals(room.getString("owner")) || users.contains(userId)) {
                            joinAsModerator(room, user, I18n.acceptLanguage(request), instance, joiningHandler);
                        } else {
                            joinAsAttendee(room, user, I18n.acceptLanguage(request), instance, joiningHandler);
                        }
                    });
                });
            });
        }));
    }


    // React pages of the join window: the room path prefix is kept for the JSON API.
    private String joinPagePath(String roomId, String page) {
        return pathPrefix + "/join/" + roomId + "/" + page;
    }

    private static void renderJoinUrl(HttpServerRequest request, String url) {
        renderJson(request, new JsonObject().put("url", url));
    }

    // Waiting users have no share on the room: like the join route, any authenticated user may ask whether its session runs.
    @Get("/rooms/:id/join/status")
    @SecuredAction(value = "", type = ActionType.AUTHENTICATED)
    @ApiDoc("Tell the users waiting to join a room whether its session is running")
    public void joinStatus(HttpServerRequest request) {
        String id = request.getParam("id");
        UserUtils.getUserInfos(eb, request, user -> {
            if (user == null) {
                unauthorized(request);
                return;
            }
            roomService.get(id, event -> {
                if (event.isLeft()) {
                    log.error("[WebConference@joinStatus] Failed to retrieve room " + id, event.left().getValue());
                    renderError(request);
                    return;
                }

                JsonObject room = event.right().getValue();
                if (room.isEmpty()) {
                    notFound(request);
                    return;
                }
                String activeSession = room.getString(Field.ACTIVE_SESSION);
                if (activeSession == null) {
                    renderJson(request, new JsonObject().put("opened", false));
                    return;
                }

                RoomProviderPool.getSingleton().getInstance(request, user).onComplete(ar -> {
                    if (ar.failed() || ar.result() == null) {
                        log.error("[WebConference@joinStatus] Failed to get a video provider instance.", ar.cause());
                        renderError(request);
                        return;
                    }
                    ar.result().isMeetingRunning(activeSession, running -> {
                        if (running.isLeft()) {
                            log.error("[WebConference@joinStatus] Failed to check meeting " + activeSession, running.left().getValue());
                            renderError(request);
                            return;
                        }
                        renderJson(request, new JsonObject().put("opened", running.right().getValue()));
                    });
                });
            });
        });
    }

    @Get("/rooms/:id/structure/opened-rooms")
    @SecuredAction(value = "", type = ActionType.AUTHENTICATED)
    @ApiDoc("List the open rooms of the structure of a room, with their owners")
    public void listStructureOpenedRooms(HttpServerRequest request) {
        String id = request.getParam("id");
        UserUtils.getUserInfos(eb, request, user -> {
            if (user == null) {
                unauthorized(request);
                return;
            }
            roomService.get(id, event -> {
                if (event.isLeft()) {
                    log.error("[WebConference@listStructureOpenedRooms] Failed to retrieve room " + id, event.left().getValue());
                    renderError(request);
                    return;
                }

                JsonObject room = event.right().getValue();
                if (room.isEmpty()) {
                    notFound(request);
                    return;
                }
                // Anyone joining the room lands on the structure limit page, rights or not:
                // the owners of the open rooms are only listed to the room owner and the members of its structure.
                String structure = room.getString(Field.STRUCTURE);
                boolean isOwner = user.getUserId().equals(room.getString("owner"));
                boolean inStructure = structure != null && user.getStructures() != null && user.getStructures().contains(structure);
                if (!isOwner && !inStructure) {
                    forbidden(request);
                    return;
                }
                if (structure == null || structure.isEmpty()) {
                    renderJson(request, new JsonArray());
                    return;
                }
                structureService.retrieveActiveUsers(structure, arrayResponseHandler(request));
            });
        });
    }

    @Post("/rooms/:id/end")
    @SecuredAction(value = WebConference.CONTRIB_SHARING_RIGHT, type = ActionType.RESOURCE)
    @ResourceFilter(RoomFilter.class)
    @ApiDoc("Close meeting room")
    public void end(HttpServerRequest request) {
        String roomId = request.getParam("id");
        roomService.get(roomId, evt -> {
            if (evt.isLeft()) {
                log.error("[WebConference@end] Failed to retrieve room : " + roomId);
                renderError(request);
                return;
            }

            JsonObject room = evt.right().getValue();
            if (!room.containsKey("active_session")) {
                notFound(request);
                return;
            }

            String activeSession = room.getString("active_session");
            String moderatorPW = room.getString("moderator_pw");

            if (activeSession == null) {
                noContent(request);
                return;
            }

            RoomProviderPool.getSingleton().getInstance(request).onComplete(ar -> {
                RoomProvider instance = ar.result();
                if (instance == null) {
                    log.error("[WebConference@end] Failed to get a video provider instance.");
                    renderError(request);
                    return;
                }

                instance.end(activeSession, moderatorPW, endEvt -> {
                    if (endEvt.isLeft()) {
                        log.error("[WebConference@end] Failed to end session " + activeSession);
                        renderError(request);
                    } else {
                        sessionService.end(activeSession, event -> {
                            if (event.isLeft()) {
                                log.error("[WebConference@end] Failed to end sql session " + activeSession, event.left().getValue());
                                renderError(request);
                            } else {
                                room.remove("opener");
                                roomService.update(room.getString("id"), room, updateRoomEvent -> {
                                    if (updateRoomEvent.isLeft()) {
                                        log.error("[WebConference@end] Failed to update room opener for room : " + room.getString("id"));
                                        renderError(request);
                                        return;
                                    }

                                    noContent(request);
                                });
                            }
                        });
                    }
                });
            });
        });
    }

    @Get("/rooms/:id/running")
    @ApiDoc("Is meeting meeting")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.CONTRIB_SHARING_RIGHT, type = ActionType.RESOURCE)
    public void isMeetingRunning(HttpServerRequest request) {
        String roomId = request.getParam("id");
        roomService.get(roomId, evt -> {
            if (evt.isLeft()) {
                log.error("[WebConference@getMeetingInfos] Failed to retrieve room : " + roomId);
                renderError(request);
                return;
            }

            JsonObject room = evt.right().getValue();
            if (!room.containsKey("active_session")) {
                notFound(request);
                return;
            }

            String activeSession = room.getString("active_session");

            if (activeSession == null) {
                noContent(request);
                return;
            }

            RoomProviderPool.getSingleton().getInstance(request).onComplete(ar -> {
                RoomProvider instance = ar.result();
                if (instance == null) {
                    log.error("[WebConference@getMeetingInfos] Failed to get a video provider instance.");
                    renderError(request);
                    return;
                }

                instance.isMeetingRunning(activeSession, isRunning -> {
                    if (isRunning.isLeft()) {
                        log.error("[WebConference@isMeetingRunning] Failed to check meeting running meeting : " + activeSession);
                        renderError(request);
                        return;
                    }
                    renderJson(request, new JsonObject().put("running", isRunning.right().getValue()));
                });
            });
        });
    }

    @Get("/rooms/:id/meetingInfo")
    @ApiDoc("Get infos about a current meeting")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.CONTRIB_SHARING_RIGHT, type = ActionType.RESOURCE)
    public void getMeetingInfo(HttpServerRequest request) {
        String roomId = request.getParam("id");
        roomService.get(roomId, evt -> {
            if (evt.isLeft()) {
                log.error("[WebConference@getMeetingInfos] Failed to retrieve room : " + roomId);
                renderError(request);
                return;
            }

            JsonObject room = evt.right().getValue();
            if (!room.containsKey("active_session")) {
                notFound(request);
                return;
            }

            String activeSession = room.getString("active_session");

            if (activeSession == null) {
                noContent(request);
                return;
            }

            RoomProviderPool.getSingleton().getInstance(request).onComplete(ar -> {
                RoomProvider instance = ar.result();
                if (instance == null) {
                    log.error("[WebConference@getMeetingInfos] Failed to get a video provider instance.");
                    renderError(request);
                    return;
                }

                instance.getMeetingInfo(activeSession, getMeetingInfoEvt -> {
                    if (getMeetingInfoEvt.isLeft()) {
                        log.error("[WebConference@getMeetingInfos] Failed to get meeting infos session " + activeSession);
                        renderError(request);
                    } else {
                        renderJson(request, getMeetingInfoEvt.right().getValue());
                    }
                });
            });
        });
    }

    @Post("/rooms/:id/invitation")
    @ApiDoc("Send an invitation by mail to all the wanted users")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.MANAGER_SHARING_RIGHT, type = ActionType.RESOURCE)
    public void sendInvitation(HttpServerRequest request) {
        RequestUtils.bodyToJson(request, mail -> UserUtils.getUserInfos(eb, request, user -> {
            if (user == null) {
                log.error("User not found in session.");
                unauthorized(request);
                return;
            }
            Set<String> invitees = inviteeIds(mail.getValue("invitees"));
            if (invitees == null || invitees.isEmpty()) {
                badRequest(request);
                return;
            }
            if (invitees.size() > config.getInteger("invitation-max-invitees", DEFAULT_MAX_INVITEES)) {
                badRequest(request, "webconference.invitation.error.too.many");
                return;
            }

            // The messaging trusts the modules on its bus and sends to any id: the module checks, as the
            // messaging does for its own mails, that the sender can see every invitee.
            userService.filterVisibles(user.getUserId(), invitees).onComplete(visibles -> {
                if (visibles.failed()) {
                    log.error("[WebConference@sendInvitation] Failed to check the invitees of room " + request.getParam("id"), visibles.cause());
                    renderError(request);
                    return;
                }
                if (!visibles.result().containsAll(invitees)) {
                    forbidden(request);
                    return;
                }
                sendInvitationMails(request, user, mail, invitees);
            });
        }));
    }

    private void sendInvitationMails(HttpServerRequest request, UserInfos user, JsonObject mail, Set<String> invitees) {
        String subject = XSSUtils.stripXSS(mail.getString("subject", ""));
        String body = XSSUtils.stripXSS(mail.getString("body", ""));
        List<Future<Void>> sends = new ArrayList<>();
        for (JsonArray recipients : recipientBatches(invitees, config.getInteger("zimbra-max-recipients", 50))) {
            sends.add(sendMail(user, subject, body, recipients));
        }
        Future.all(sends).onComplete(sent -> {
            if (sent.failed()) {
                log.error("[WebConference@sendInvitation] Failed to send the invitation of room " + request.getParam("id"), sent.cause());
                renderError(request);
                return;
            }
            ok(request);
        });
    }

    // Null when the list holds anything but ids. An invitee listed twice, in two bookmarks say, gets one mail.
    private static Set<String> inviteeIds(Object invitees) {
        if (!(invitees instanceof JsonArray)) {
            return null;
        }
        Set<String> ids = new LinkedHashSet<>();
        for (Object id : (JsonArray) invitees) {
            if (!(id instanceof String) || ((String) id).isEmpty()) {
                return null;
            }
            ids.add((String) id);
        }
        return ids;
    }

    private Future<Void> sendMail(UserInfos user, String subject, String body, JsonArray recipients) {
        JsonObject message = new JsonObject()
                .put("subject", subject)
                .put("body", body)
                .put("to", new JsonArray())
                .put("cci", recipients);
        JsonObject action = new JsonObject()
                .put("action", "send")
                .put("userId", user.getUserId())
                .put("username", user.getUsername())
                .put("message", message);

        Promise<Void> promise = Promise.promise();
        eb.request("org.entcore.conversation", action, (AsyncResult<Message<JsonObject>> reply) -> {
            if (reply.failed()) {
                promise.fail(reply.cause());
            } else if (!"ok".equals(reply.result().body().getString("status"))) {
                promise.fail(reply.result().body().getString("message", "Conversation refused the invitation"));
            } else {
                promise.complete();
            }
        });
        return promise.future();
    }

    // The mail server caps the recipients of one message.
    private static List<JsonArray> recipientBatches(Set<String> invitees, int batchSize) {
        List<JsonArray> batches = new ArrayList<>();
        JsonArray batch = new JsonArray();
        for (String id : invitees) {
            batch.add(id);
            if (batch.size() == batchSize) {
                batches.add(batch);
                batch = new JsonArray();
            }
        }
        if (!batch.isEmpty()) {
            batches.add(batch);
        }
        return batches;
    }


    @Get("/rooms/rights/all")
    @ApiDoc("Get my rights for all the rooms")
    @SecuredAction(value = "", type = ActionType.AUTHENTICATED)
    public void getAllMyRoomRights(HttpServerRequest request) {
        UserUtils.getUserInfos(eb, request, user -> {
            if (user != null) {
                List<String> groupsAndUserIds = new ArrayList();
                groupsAndUserIds.add(user.getUserId());
                if (user.getGroupsIds() != null) {
                    groupsAndUserIds.addAll(user.getGroupsIds());
                }
                roomService.getAllMyRoomRights(groupsAndUserIds, arrayResponseHandler(request));
            } else {
                log.error("User not found in session.");
                Renders.unauthorized(request);
            }
        });
    }

    // Sharing functions

    @Override
    @Get("/share/json/:id")
    @ApiDoc("List rights for a given room")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.MANAGER_SHARING_RIGHT, type = ActionType.RESOURCE)
    public void shareJson(final HttpServerRequest request) {
        super.shareJson(request, false);
    }

    @Put("/share/json/:id")
    @ApiDoc("Add rights for a given room")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.MANAGER_SHARING_RIGHT, type = ActionType.RESOURCE)
    public void shareSubmit(final HttpServerRequest request) {
        super.shareJsonSubmit(request, null, false);
    }

    @Put("/share/resource/:id")
    @ApiDoc("Add rights for a given room")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.MANAGER_SHARING_RIGHT, type = ActionType.RESOURCE)
    public void shareResource(final HttpServerRequest request) {
        RequestUtils.bodyToJson(request, pathPrefix + "share", share -> {
            UserUtils.getUserInfos(eb, request, user -> {
                if (user != null) {
                    final String roomId = request.params().get("id");
                    JsonObject users = sharedWith(share, "users");

                    // Update 'collab' property as needed
                    List<Map<String, Object>> idsObjects = new ArrayList<>();
                    idsObjects.add(users.getMap());
                    idsObjects.add(sharedWith(share, "groups").getMap());
                    idsObjects.add(sharedWith(share, "bookmarks").getMap());
                    updateRoomCollabProp(roomId, user, idsObjects);

                    // Fix bug auto-unsharing
                    roomService.getSharedWithMe(roomId, user, event -> {
                        if (event.isRight() && event.right().getValue() != null) {
                            JsonArray rights = event.right().getValue();
                            JsonArray ownRights = new JsonArray();
                            for (int i = 0; i < rights.size(); i++) {
                                ownRights.add(rights.getJsonObject(i).getString("action"));
                            }
                            users.put(user.getUserId(), ownRights);

                            // Classic sharing stuff (putting or removing ids from form_shares table accordingly)
                            this.getShareService().share(user.getUserId(), roomId, share, r -> {
                                if (r.isRight()) {
                                    this.doShareSucceed(request, roomId, user, share, r.right().getValue(), false);
                                } else {
                                    JsonObject error = (new JsonObject()).put("error", r.left().getValue());
                                    Renders.renderJson(request, error, 400);
                                }
                            });
                        } else {
                            log.error("[WebConference@getSharedWithMe] Fail to get user's shared rights");
                            renderError(request);
                        }
                    });
                } else {
                    log.error("User not found in session.");
                    unauthorized(request);
                }
            });
        });
    }

    // The share panel may leave out a kind of member it shares with nobody: the share service reads it as empty too.
    private static JsonObject sharedWith(JsonObject share, String kind) {
        JsonObject members = share.getJsonObject(kind);
        if (members == null) {
            members = new JsonObject();
            share.put(kind, members);
        }
        return members;
    }

    private void updateRoomCollabProp(String roomId, UserInfos user, List<Map<String, Object>> idsObjects) {
        roomService.get(roomId, getEvent -> {
            if (getEvent.isRight()) {
                JsonObject room = getEvent.right().getValue();
                if (room.isEmpty()) {
                    log.error("[WebConference@updateRoomCollabProp] Room not found : " + roomId);
                    return;
                }

                boolean isShared = false;
                int i = 0;
                while (!isShared && i < idsObjects.size()) { // Iterate over "users", "groups", "bookmarks"
                    int j = 0;
                    Map<String, Object> o = idsObjects.get(i);
                    List<Object> values = new ArrayList<>(o.values());

                    while (!isShared && j < values.size()) { // Iterate over each pair id-actions
                        if (values.get(j) instanceof List) {
                            List<String> actions = (ArrayList) (values.get(j));

                            int k = 0;
                            while (!isShared && k < actions.size()) { // Iterate over each action for an id
                                if (actions.get(k).equals(WebConference.CONTRIB_SHARING_BEHAVIOUR) ||
                                        actions.get(k).equals(WebConference.MANAGER_SHARING_BEHAVIOUR)) {
                                    isShared = true;
                                }
                                k++;
                            }
                        }

                        j++;
                    }
                    i++;
                }

                if (!isShared && !user.getUserId().equals(room.getString("owner"))) {
                    isShared = true;
                }

                room.put("collab", isShared);
                roomService.update(roomId, room, updateEvent -> {
                    if (updateEvent.isLeft()) {
                        log.error("[WebConference@updateRoomCollabProp] Fail to update room : " + updateEvent.left().getValue());
                    }
                });
            } else {
                log.error("[WebConference@updateRoomCollabProp] Fail to get room : " + getEvent.left().getValue());
            }
        });
    }

    //Streaming API

    @Post("/rooms/:id/stream/start")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.CONTRIB_SHARING_RIGHT, type = ActionType.RESOURCE)
    @ApiDoc("Start stream by room id")
    public void startStream(HttpServerRequest request) {
        String id = request.getParam("id");
        UserUtils.getUserInfos(eb, request, user -> roomService.get(id, event -> {
            if (event.isLeft()) {
                renderError(request);
                return;
            }
            RoomProviderPool.getSingleton().getInstance(request, user).onComplete(ar -> {
                RoomProvider instance = ar.result();
                if (instance == null) {
                    log.error("[WebConference@join] Failed to get a video provider instance.");
                    renderError(request);
                    return;
                }

                JsonObject room = event.right().getValue();
                String activeSession = room.getString("active_session");

                if (activeSession == null) {
                    noContent(request);
                    return;
                }
                instance.startStreaming(activeSession, startStreamingEvent -> {
                    if (startStreamingEvent.isLeft()) {
                        log.error("[WebConference@startStream] Failed to start the stream of session " + activeSession);
                        renderError(request);
                        return;
                    }
                    saveStreamingState(activeSession, true).onComplete(saved -> renderJson(request, new JsonObject()));
                });

            });
        }));
    }

    @Post("/rooms/:id/stream/stop")
    @ResourceFilter(RoomFilter.class)
    @SecuredAction(value = WebConference.CONTRIB_SHARING_RIGHT, type = ActionType.RESOURCE)
    @ApiDoc("Stop stream by room id")
    public void stopStream(HttpServerRequest request) {
        String id = request.getParam("id");
        UserUtils.getUserInfos(eb, request, user -> roomService.get(id, event -> {
            if (event.isLeft()) {
                renderError(request);
                return;
            }
            RoomProviderPool.getSingleton().getInstance(request, user).onComplete(ar -> {
                RoomProvider instance = ar.result();
                if (instance == null) {
                    log.error("[WebConference@join] Failed to get a video provider instance.");
                    renderError(request);
                    return;
                }

                JsonObject room = event.right().getValue();
                String activeSession = room.getString("active_session");

                if (activeSession == null) {
                    noContent(request);
                    return;
                }
                instance.stopStreaming(activeSession, stopStreamingEvent -> {
                    if (stopStreamingEvent.isLeft()) {
                        log.error("[WebConference@stopStream] Failed to stop the stream of session " + activeSession);
                        renderError(request);
                        return;
                    }
                    saveStreamingState(activeSession, false).onComplete(saved -> renderJson(request, new JsonObject()));
                });

            });
        }));
    }

    // The stream did change: failing to record it only leaves the button showing the previous state.
    private Future<Void> saveStreamingState(String sessionId, boolean streaming) {
        return sessionService.setStreaming(sessionId, streaming)
                .onFailure(err -> log.error("[WebConference@saveStreamingState] Failed to save the stream state of session " + sessionId, err));
    }

}
