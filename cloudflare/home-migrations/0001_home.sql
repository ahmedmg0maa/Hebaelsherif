CREATE TABLE home_current (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL CHECK (version > 0),
  draft TEXT NOT NULL CHECK (json_valid(draft) AND length(CAST(draft AS BLOB)) <= 75000),
  published TEXT CHECK (published IS NULL OR (json_valid(published) AND length(CAST(published AS BLOB)) <= 75000)),
  published_version INTEGER CHECK (published_version > 0 AND published_version <= version),
  actor TEXT NOT NULL CHECK (length(actor) > 0),
  updated_at TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('save','publish','restore')),
  restored_from INTEGER,
  CHECK ((published IS NULL) = (published_version IS NULL))
);

CREATE TABLE home_revisions (
  version INTEGER PRIMARY KEY,
  operation TEXT NOT NULL CHECK (operation IN ('save','publish','restore')),
  snapshot TEXT NOT NULL CHECK (json_valid(snapshot)),
  actor TEXT NOT NULL,
  created_at TEXT NOT NULL,
  restored_from INTEGER
);

CREATE TRIGGER home_audit_create AFTER INSERT ON home_current BEGIN
  INSERT INTO home_revisions VALUES (new.version, new.operation, new.draft, new.actor, new.updated_at, new.restored_from);
END;

CREATE TRIGGER home_audit_update AFTER UPDATE ON home_current BEGIN
  INSERT INTO home_revisions VALUES (new.version, new.operation, new.draft, new.actor, new.updated_at, new.restored_from);
END;
