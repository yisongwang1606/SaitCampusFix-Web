CREATE TABLE facility_notices (
    notice_id text PRIMARY KEY,
    title text NOT NULL,
    building text NOT NULL REFERENCES buildings(name),
    room text NOT NULL,
    public_update text NOT NULL,
    active boolean NOT NULL DEFAULT true
);
INSERT INTO facility_notices (notice_id, title, building, room, public_update)
VALUES ('FAC-018', 'Loose library shelf', 'Library', 'L-102', 'A loose shelf was reported. Its position in the room is not listed.');

CREATE TABLE repair_observations (
    id uuid PRIMARY KEY,
    reporter_id varchar(32) NOT NULL REFERENCES demo_actors(actor_id),
    request_id text REFERENCES repair_requests(request_id) ON DELETE CASCADE,
    notice_id text REFERENCES facility_notices(notice_id),
    room varchar(100) NOT NULL,
    note varchar(2000),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
    CHECK (num_nonnulls(request_id, notice_id) = 1)
);
CREATE INDEX repair_observations_expiry ON repair_observations(expires_at);
GRANT SELECT ON facility_notices TO campusfix_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON repair_observations TO campusfix_app;

ALTER TABLE repair_requests ADD COLUMN intake_key uuid;
CREATE UNIQUE INDEX request_intake_key ON repair_requests(reporter_id, intake_key);
