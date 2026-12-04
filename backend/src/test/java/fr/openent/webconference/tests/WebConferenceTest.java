package fr.openent.webconference.tests;

import fr.openent.webConference.WebConference;
import io.vertx.core.json.JsonObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class WebConferenceTest {
    private JsonObject platformConfig;

    @Before
    public void saveConfig() {
        platformConfig = WebConference.webconfConfig;
    }

    @After
    public void restoreConfig() {
        WebConference.webconfConfig = platformConfig;
    }

    @Test
    public void publicLinksAreAllowedByThePlatformFlag() {
        WebConference.webconfConfig = new JsonObject().put("allow-public-link", true);

        assertTrue(WebConference.isGuestLinkAllowed());
    }

    // Deployments may set the flag from an environment variable, so as text.
    @Test
    public void flagWrittenAsTextIsUnderstood() {
        WebConference.webconfConfig = new JsonObject().put("allow-public-link", "true");

        assertTrue(WebConference.isGuestLinkAllowed());
    }

    @Test
    public void publicLinksAreForbiddenByDefault() {
        WebConference.webconfConfig = new JsonObject();
        assertFalse(WebConference.isGuestLinkAllowed());

        WebConference.webconfConfig = new JsonObject().put("allow-public-link", false);
        assertFalse(WebConference.isGuestLinkAllowed());
    }

    @Test
    public void publicLinksAreForbiddenBeforeTheModuleHasStarted() {
        WebConference.webconfConfig = null;

        assertFalse(WebConference.isGuestLinkAllowed());
    }
}
