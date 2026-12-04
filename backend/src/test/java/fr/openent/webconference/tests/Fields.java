package fr.openent.webconference.tests;

import java.lang.reflect.Field;

/** The module builds its collaborators itself: tests swap them through their private fields. */
final class Fields {
    private Fields() {
    }

    static void set(Object target, String name, Object value) {
        try {
            find(target.getClass(), name).set(target, value);
        } catch (IllegalAccessException e) {
            throw new IllegalStateException(e);
        }
    }

    @SuppressWarnings("unchecked")
    static <T> T get(Object target, String name) {
        try {
            return (T) find(target.getClass(), name).get(target);
        } catch (IllegalAccessException e) {
            throw new IllegalStateException(e);
        }
    }

    private static Field find(Class<?> type, String name) {
        for (Class<?> current = type; current != null; current = current.getSuperclass()) {
            try {
                Field field = current.getDeclaredField(name);
                field.setAccessible(true);
                return field;
            } catch (NoSuchFieldException ignored) {
                // Look in the parent class.
            }
        }
        throw new IllegalArgumentException("No field " + name + " in " + type.getName());
    }
}
