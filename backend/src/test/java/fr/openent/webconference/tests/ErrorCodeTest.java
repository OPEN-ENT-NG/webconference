package fr.openent.webconference.tests;

import fr.openent.webConference.bigbluebutton.ErrorCode;
import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

public class ErrorCodeTest {
    @Test
    public void bbbMessageKeyFindsItsErrorCode() {
        assertEquals(ErrorCode.TOO_MANY_SESSIONS_PER_STRUCTURE, ErrorCode.get("tooManySessionsPerStructure"));
        assertEquals(ErrorCode.TOO_MANY_USERS, ErrorCode.get("tooManyUsers"));
        assertEquals(ErrorCode.TOO_MANY_SESSIONS, ErrorCode.get("tooManySessions"));
    }

    // The join route renders a plain error for anything that is not a known platform limit.
    @Test
    public void otherMessagesHaveNoErrorCode() {
        assertNull(ErrorCode.get("checksumError"));
        assertNull(ErrorCode.get("TOOMANYUSERS"));
        assertNull(ErrorCode.get(""));
        assertNull(ErrorCode.get(null));
    }
}
