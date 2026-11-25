ALTER TABLE webconference.session
    ADD COLUMN waiting_room boolean NOT NULL DEFAULT FALSE,
    ADD COLUMN streaming boolean NOT NULL DEFAULT FALSE;
