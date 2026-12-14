-- FixFlow is reached through the NestJS API, never through the public Data API.
CREATE SCHEMA IF NOT EXISTS fixflow;
REVOKE ALL ON SCHEMA fixflow FROM PUBLIC;

CREATE TABLE fixflow.categories (
  id integer PRIMARY KEY CHECK (id > 0),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 3 AND 50 AND name = btrim(name)),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 10 AND 300),
  active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX categories_name_unique ON fixflow.categories (lower(name));

CREATE TABLE fixflow.users (
  id integer PRIMARY KEY CHECK (id > 0),
  auth_id uuid NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (length(btrim(full_name)) BETWEEN 3 AND 80),
  email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND length(email) <= 254),
  password_hash text NOT NULL CHECK (length(password_hash) >= 60),
  role text NOT NULL CHECK (role IN ('REQUESTER','TECHNICIAN','DISPATCHER'))
);

CREATE TABLE fixflow.technician_categories (
  technician_id integer NOT NULL REFERENCES fixflow.users(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  category_id integer NOT NULL REFERENCES fixflow.categories(id) DEFERRABLE INITIALLY DEFERRED,
  PRIMARY KEY (technician_id, category_id)
);
CREATE INDEX technician_categories_category_idx ON fixflow.technician_categories(category_id);

CREATE TABLE fixflow.requests (
  id integer PRIMARY KEY CHECK (id > 0),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 5 AND 100),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 20 AND 1000),
  category_id integer NOT NULL REFERENCES fixflow.categories(id) DEFERRABLE INITIALLY DEFERRED,
  building text NOT NULL CHECK (length(btrim(building)) BETWEEN 2 AND 80),
  room text NOT NULL CHECK (length(btrim(room)) BETWEEN 1 AND 30),
  priority text NOT NULL CHECK (priority IN ('LOW','MEDIUM','HIGH')),
  requester_id integer NOT NULL REFERENCES fixflow.users(id) DEFERRABLE INITIALLY DEFERRED,
  status text NOT NULL CHECK (status IN ('OPEN','ASSIGNED','IN_PROGRESS','RESOLVED','CLOSED','CANCELLED')),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  completed_by_technician_id integer REFERENCES fixflow.users(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX requests_requester_idx ON fixflow.requests(requester_id);
CREATE INDEX requests_category_idx ON fixflow.requests(category_id);
CREATE INDEX requests_completed_by_idx ON fixflow.requests(completed_by_technician_id);
CREATE INDEX requests_newest_idx ON fixflow.requests(created_at DESC, id DESC);

CREATE TABLE fixflow.assignments (
  request_id integer PRIMARY KEY REFERENCES fixflow.requests(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  technician_id integer NOT NULL REFERENCES fixflow.users(id) DEFERRABLE INITIALLY DEFERRED,
  assigned_by integer NOT NULL REFERENCES fixflow.users(id) DEFERRABLE INITIALLY DEFERRED,
  assigned_at timestamptz NOT NULL
);
CREATE INDEX assignments_technician_idx ON fixflow.assignments(technician_id);
CREATE INDEX assignments_actor_idx ON fixflow.assignments(assigned_by);

CREATE TABLE fixflow.status_history (
  id integer PRIMARY KEY CHECK (id > 0),
  request_id integer NOT NULL REFERENCES fixflow.requests(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  old_status text CHECK (old_status IN ('OPEN','ASSIGNED','IN_PROGRESS','RESOLVED','CLOSED','CANCELLED')),
  new_status text NOT NULL CHECK (new_status IN ('OPEN','ASSIGNED','IN_PROGRESS','RESOLVED','CLOSED','CANCELLED')),
  actor_id integer NOT NULL REFERENCES fixflow.users(id) DEFERRABLE INITIALLY DEFERRED,
  occurred_at timestamptz NOT NULL,
  note text,
  CHECK (old_status IS NOT NULL OR new_status = 'OPEN')
);
CREATE INDEX status_history_request_idx ON fixflow.status_history(request_id,id);
CREATE INDEX status_history_actor_idx ON fixflow.status_history(actor_id);

CREATE TABLE fixflow.feedback (
  id integer PRIMARY KEY CHECK (id > 0),
  request_id integer NOT NULL UNIQUE REFERENCES fixflow.requests(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  requester_id integer NOT NULL REFERENCES fixflow.users(id) DEFERRABLE INITIALLY DEFERRED,
  technician_id integer NOT NULL REFERENCES fixflow.users(id) DEFERRABLE INITIALLY DEFERRED,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text CHECK (comment IS NULL OR length(btrim(comment)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL
);
CREATE INDEX feedback_requester_idx ON fixflow.feedback(requester_id);
CREATE INDEX feedback_technician_idx ON fixflow.feedback(technician_id);

CREATE TABLE fixflow.counters (
  entity text PRIMARY KEY CHECK (entity IN ('user','category','request','history','feedback')),
  value integer NOT NULL CHECK (value >= 0)
);
INSERT INTO fixflow.counters(entity,value) VALUES ('user',0),('category',0),('request',0),('history',0),('feedback',0);

-- A dedicated backend role gets only data access. The migration owner retains DDL privileges.
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fixflow_backend') THEN
    CREATE ROLE fixflow_backend NOLOGIN;
  END IF;
END
$roles$;
GRANT USAGE ON SCHEMA fixflow TO fixflow_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON fixflow.categories, fixflow.users, fixflow.technician_categories,
  fixflow.requests, fixflow.assignments, fixflow.status_history, fixflow.feedback, fixflow.counters TO fixflow_backend;

-- Defense in depth even if someone later exposes the schema in Supabase settings.
DO $security$
DECLARE table_name text; api_role text;
BEGIN
  FOR table_name IN SELECT tablename FROM pg_tables WHERE schemaname = 'fixflow' AND tablename <> 'schema_migrations' LOOP
    EXECUTE format('ALTER TABLE fixflow.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON fixflow.%I FROM PUBLIC', table_name);
    EXECUTE format('CREATE POLICY backend_access ON fixflow.%I TO fixflow_backend USING (true) WITH CHECK (true)', table_name);
    FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS (SELECT FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON fixflow.%I FROM %I', table_name, api_role);
      END IF;
    END LOOP;
  END LOOP;
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA fixflow FROM %I', api_role);
    END IF;
  END LOOP;
END
$security$;
