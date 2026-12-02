CREATE TABLE press_items (
  id TEXT PRIMARY KEY,
  outlet TEXT NOT NULL CHECK (length(trim(outlet)) BETWEEN 2 AND 160),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 4 AND 240),
  kind TEXT NOT NULL CHECK (kind IN ('article', 'interview', 'podcast', 'video', 'event')),
  source_classification TEXT NOT NULL CHECK (source_classification IN ('independent_editorial', 'partner', 'owned_channel', 'event')),
  original_url TEXT NOT NULL CHECK (original_url LIKE 'https://%'),
  published_on TEXT NOT NULL,
  excerpt TEXT NOT NULL CHECK (length(excerpt) <= 500),
  status TEXT NOT NULL CHECK (status IN ('draft', 'scheduled', 'published', 'archived')),
  publish_at TEXT,
  is_featured INTEGER NOT NULL CHECK (is_featured IN (0, 1)),
  show_home INTEGER NOT NULL CHECK (show_home IN (0, 1)),
  show_about INTEGER NOT NULL CHECK (show_about IN (0, 1)),
  sort INTEGER NOT NULL CHECK (sort BETWEEN 0 AND 10000),
  cover BLOB,
  cover_mime TEXT,
  cover_alt TEXT,
  cover_rights TEXT,
  logo BLOB,
  logo_mime TEXT,
  logo_rights TEXT,
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  CHECK (status != 'scheduled' OR publish_at IS NOT NULL),
  CHECK (status NOT IN ('published','scheduled') OR kind != 'event' OR source_classification != 'independent_editorial'),
  CHECK (cover IS NULL OR (length(cover) BETWEEN 1 AND 204800 AND cover_mime IS NOT NULL AND
    cover_mime IN ('image/jpeg','image/png','image/webp') AND length(coalesce(trim(cover_rights), '')) >= 3 AND length(coalesce(trim(cover_alt), '')) >= 2)),
  CHECK (logo IS NULL OR (length(logo) BETWEEN 1 AND 204800 AND logo_mime IS NOT NULL AND
    logo_mime IN ('image/jpeg','image/png','image/webp') AND length(coalesce(trim(logo_rights), '')) >= 3))
);
CREATE INDEX press_status_date ON press_items(status, publish_at);
CREATE INDEX press_updated_index ON press_items(updated_at DESC, id);

CREATE TABLE press_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id TEXT NOT NULL REFERENCES press_items(id),
  actor_id TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  version INTEGER NOT NULL,
  happened_at TEXT NOT NULL
);
CREATE TRIGGER press_audit_insert AFTER INSERT ON press_items BEGIN
  INSERT INTO press_audit(item_id, actor_id, previous_status, new_status, version, happened_at)
    VALUES (new.id, new.updated_by, NULL, new.status, new.version, new.updated_at);
END;
CREATE TRIGGER press_audit_update AFTER UPDATE ON press_items BEGIN
  INSERT INTO press_audit(item_id, actor_id, previous_status, new_status, version, happened_at)
    VALUES (new.id, new.updated_by, old.status, new.status, new.version, new.updated_at);
END;
