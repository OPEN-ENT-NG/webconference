package fr.openent.webconference.tests;

import fr.openent.webConference.tiers.RoomProvider;
import fr.openent.webConference.tiers.RoomProviderPool;

import java.util.HashMap;
import java.util.Map;

/** Points the shared provider pool to test providers, then gives it back its own ones. */
final class ProviderPoolStub {
    private static final String PROVIDERS = "roomProviders";

    private final Map<String, RoomProvider> original;

    private ProviderPoolStub(Map<String, RoomProvider> providers) {
        original = Fields.get(RoomProviderPool.getSingleton(), PROVIDERS);
        Fields.set(RoomProviderPool.getSingleton(), PROVIDERS, new HashMap<>(providers));
    }

    static ProviderPoolStub withDefault(RoomProvider provider) {
        Map<String, RoomProvider> providers = new HashMap<>();
        providers.put("*", provider);
        return new ProviderPoolStub(providers);
    }

    static ProviderPoolStub empty() {
        return new ProviderPoolStub(new HashMap<>());
    }

    void restore() {
        Fields.set(RoomProviderPool.getSingleton(), PROVIDERS, original);
    }
}
