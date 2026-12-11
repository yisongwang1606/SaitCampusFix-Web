ALTER TABLE demo_actors ADD COLUMN email varchar(254);
-- Only synthetic reporter profiles get local mail-preview addresses.
UPDATE demo_actors SET email=lower(actor_id) || '@campusfix.test'
WHERE actor_id IN ('REP-001','REP-002','REP-007');
CREATE TABLE closure_batches (
    id uuid PRIMARY KEY,
    dispatcher varchar(32) NOT NULL REFERENCES demo_actors(actor_id),
    undo_until timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '10 seconds'),
    undone boolean NOT NULL DEFAULT false
);
CREATE INDEX closure_dispatcher_idx ON closure_batches(dispatcher, undo_until DESC);
CREATE TABLE closure_items (
    batch_id uuid NOT NULL REFERENCES closure_batches(id) ON DELETE CASCADE,
    request_id text NOT NULL REFERENCES repair_requests(request_id) ON DELETE CASCADE,
    closed_revision integer NOT NULL,
    previous_note varchar(1200) NOT NULL,
    mail_state text NOT NULL DEFAULT 'queued' CHECK (mail_state IN ('queued','sent','cancelled')),
    retry_after timestamptz NOT NULL DEFAULT now(),
    attempts integer NOT NULL DEFAULT 0,
    PRIMARY KEY (batch_id, request_id)
);
CREATE INDEX closure_delivery_idx ON closure_items(retry_after) WHERE mail_state='queued';
GRANT SELECT, INSERT, UPDATE, DELETE ON closure_batches, closure_items TO campusfix_app;
