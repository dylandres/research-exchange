-- Research Exchange schema. Safe to run more than once.
-- Apply it with `npm run db:setup`.

CREATE TABLE IF NOT EXISTS companies (
  id      text PRIMARY KEY,
  name    text NOT NULL,
  team    text NOT NULL,
  contact text NOT NULL,
  initial text NOT NULL,
  color   text NOT NULL -- Tailwind background class for the logo tile
);

CREATE TABLE IF NOT EXISTS labs (
  id               text PRIMARY KEY,
  name             text NOT NULL,
  lead             text NOT NULL,
  lead_title       text NOT NULL,
  institution      text NOT NULL,
  areas            text[] NOT NULL,
  focus            text NOT NULL,
  capacity         text NOT NULL,
  engagement_types text[] NOT NULL,
  relevant_work    text[] NOT NULL,
  data_handling    text NOT NULL,
  response_time    text NOT NULL
);

CREATE TABLE IF NOT EXISTS challenges (
  id              text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  company_id      text NOT NULL REFERENCES companies (id),
  title           text NOT NULL,
  engagement_type text NOT NULL,
  goal            text[] NOT NULL,
  research_areas  text[] NOT NULL,
  tags            text[] NOT NULL,
  constraints     text[] NOT NULL,
  duration        text NOT NULL,
  details         text[] NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS matches (
  id            text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  challenge_id  text NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
  lab_id        text NOT NULL REFERENCES labs (id),
  score         integer NOT NULL CHECK (score BETWEEN 0 AND 100),
  status        text NOT NULL DEFAULT 'notified'
                CHECK (status IN ('notified', 'interested', 'intro_scheduled')),
  why_matched   text NOT NULL,
  shared_areas  text[] NOT NULL,
  interested_at timestamptz,
  UNIQUE (challenge_id, lab_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id       text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  match_id text NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
  sender   text NOT NULL CHECK (sender IN ('company', 'researcher')),
  body     text NOT NULL,
  sent_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_match_id_idx ON messages (match_id, sent_at);

-- Times a company can offer for an intro call.
CREATE TABLE IF NOT EXISTS intro_call_slots (
  starts_at timestamptz PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS intro_invites (
  id         text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  match_id   text NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
  starts_at  timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS intro_invites_match_id_idx ON intro_invites (match_id, created_at);
