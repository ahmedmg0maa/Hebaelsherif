CREATE TABLE home_images (
  id TEXT PRIMARY KEY CHECK (length(id) = 64 AND id NOT GLOB '*[^a-f0-9]*'),
  mime TEXT NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  image BLOB NOT NULL CHECK (length(image) BETWEEN 1 AND 500000),
  created_at TEXT NOT NULL
) WITHOUT ROWID;
