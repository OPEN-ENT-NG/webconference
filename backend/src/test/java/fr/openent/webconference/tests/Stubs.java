package fr.openent.webconference.tests;

import fr.wseduc.webutils.Either;
import io.vertx.core.Future;
import io.vertx.core.Handler;
import io.vertx.core.Promise;
import io.vertx.core.Vertx;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import org.entcore.common.user.UserInfos;
import org.mockito.stubbing.Answer;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Consumer;
import java.util.function.Supplier;

final class Stubs {
    private Stubs() {
    }

    /** Answers a callback-style service call by handing the value to its last argument. */
    @SuppressWarnings("unchecked")
    static <T> Answer<Void> callback(T value) {
        return invocation -> {
            Object[] arguments = invocation.getArguments();
            ((Handler<T>) arguments[arguments.length - 1]).handle(value);
            return null;
        };
    }

    /**
     * Same as {@link #callback}, but on a later event loop turn, like the database and BBB answer: an exception
     * thrown by the caller's callback then escapes the route, as in production, instead of being caught with it.
     */
    @SuppressWarnings("unchecked")
    static <T> Answer<Void> callbackLater(Vertx vertx, T value) {
        return invocation -> {
            Object[] arguments = invocation.getArguments();
            vertx.runOnContext(next -> ((Handler<T>) arguments[arguments.length - 1]).handle(value));
            return null;
        };
    }

    /** The first answer of a callback-style call made on an event loop (see {@link #onEventLoop}), as a future. */
    static <T> Future<Either<String, T>> answerOf(Vertx vertx, Consumer<Handler<Either<String, T>>> call) {
        return onEventLoop(vertx, () -> {
            Promise<Either<String, T>> answer = Promise.promise();
            call.accept(answer::tryComplete);
            return answer.future();
        });
    }

    /**
     * Makes a call on an event loop, as the routes do. Made from the test thread, a call to the BBB client races with
     * the answer of the fake server: when the answer ends before the client has set its handlers, the body is lost and
     * the test hangs until its timeout.
     */
    static <T> Future<T> onEventLoop(Vertx vertx, Supplier<Future<T>> call) {
        Promise<T> result = Promise.promise();
        vertx.runOnContext(v -> call.get().onComplete(result));
        return result.future();
    }

    /** Waits on the test thread, so that Mockito's timed checks never block an event loop. */
    static <T> T await(Future<T> future) {
        try {
            return future.toCompletionStage().toCompletableFuture().get(10, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        } catch (ExecutionException | TimeoutException e) {
            throw new IllegalStateException(e);
        }
    }

    static <T> Either<String, T> right(T value) {
        return new Either.Right<>(value);
    }

    static <T> Either<String, T> left(String message) {
        return new Either.Left<>(message);
    }

    /** A user holding the given workflow rights, listed under their display name as in a real session. */
    static UserInfos user(String userId, String... workflows) {
        List<UserInfos.Action> actions = new ArrayList<>();
        for (String workflow : workflows) {
            UserInfos.Action action = new UserInfos.Action();
            action.setName("fr.openent.webConference.controller.SomeController|" + workflow);
            action.setDisplayName(workflow);
            action.setType("SECURED_ACTION_WORKFLOW");
            actions.add(action);
        }
        UserInfos user = new UserInfos();
        user.setUserId(userId);
        user.setUsername("User " + userId);
        user.setAuthorizedActions(actions);
        return user;
    }

    /** A platform session, as the session module stores it, with the given workflow rights. */
    static JsonObject session(String userId, JsonArray structures, JsonArray groups, String... workflows) {
        JsonArray actions = new JsonArray();
        for (String workflow : workflows) {
            actions.add(new JsonObject().put("name", workflow).put("displayName", workflow).put("type", "SECURED_ACTION_WORKFLOW"));
        }
        return new JsonObject()
                .put("userId", userId)
                .put("username", "User " + userId)
                .put("structures", structures)
                .put("groupsIds", groups)
                .put("authorizedActions", actions);
    }
}
