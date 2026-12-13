export const SCHEMA_VERSION = 5

export const migrations: Array<{ fromVersion: number; toVersion: number; sql: string[] }> = [
  {
    fromVersion: 1,
    toVersion: 2,
    sql: [
      `CREATE TABLE IF NOT EXISTS custom_field_schemas (
      id TEXT PRIMARY KEY, project_id TEXT, key TEXT NOT NULL, label TEXT NOT NULL,
      type TEXT NOT NULL, entry_type TEXT, required INTEGER DEFAULT 0,
      options TEXT DEFAULT '[]', placeholder TEXT DEFAULT '', default_value TEXT,
      sort_order INTEGER DEFAULT 0, group_label TEXT DEFAULT '',
      is_builtin INTEGER DEFAULT 0, created_at TEXT NOT NULL
    )`,
      `CREATE TABLE IF NOT EXISTS custom_field_values (
      entry_id TEXT NOT NULL, field_id TEXT NOT NULL, value_text TEXT DEFAULT '',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (entry_id, field_id),
      FOREIGN KEY (entry_id) REFERENCES entries(id) ON DELETE CASCADE
    )`,
      `CREATE TABLE IF NOT EXISTS eras (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, parent_id TEXT,
      name TEXT NOT NULL, short_name TEXT DEFAULT '', start_sort_value REAL NOT NULL,
      end_sort_value REAL NOT NULL, description TEXT DEFAULT '',
      color TEXT DEFAULT '#6366f1', created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (parent_id) REFERENCES eras(id)
    )`,
      `CREATE INDEX IF NOT EXISTS idx_eras_project ON eras(project_id);`,
      `UPDATE backlinks SET project_id = COALESCE((SELECT project_id FROM entries e WHERE e.id = backlinks.source_entry_id), '')
      WHERE project_id IS NULL OR project_id = ''`,
    ],
  },
]

export const INITIAL_SQL = `
CREATE TABLE IF NOT EXISTS project_modes (project_id TEXT PRIMARY KEY, mode TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS studio_documents (
  project_id TEXT PRIMARY KEY REFERENCES projects(id),
  document TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS novel_documents (
  project_id TEXT PRIMARY KEY REFERENCES projects(id),
  document TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS asset_data (
  asset_id TEXT PRIMARY KEY REFERENCES assets(id) ON DELETE CASCADE,
  data_url TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  schema_version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  summary TEXT DEFAULT '',
  content TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  visibility TEXT NOT NULL DEFAULT 'private',
  region TEXT DEFAULT '',
  condition TEXT DEFAULT '',
  occupants TEXT DEFAULT '',
  cover_asset_id TEXT,
  map_position_x REAL,
  map_position_y REAL,
  anchor_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

CREATE TABLE IF NOT EXISTS entry_aliases (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL,
  value TEXT NOT NULL,
  normalized_value TEXT NOT NULL,
  FOREIGN KEY (entry_id) REFERENCES entries(id)
);

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

CREATE TABLE IF NOT EXISTS entry_tags (
  entry_id TEXT NOT NULL,
  tag_id TEXT NOT NULL,
  PRIMARY KEY (entry_id, tag_id),
  FOREIGN KEY (entry_id) REFERENCES entries(id),
  FOREIGN KEY (tag_id) REFERENCES tags(id)
);

CREATE TABLE IF NOT EXISTS relations (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  source_entry_id TEXT NOT NULL,
  target_entry_id TEXT NOT NULL,
  type TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'directed',
  note TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id),
  FOREIGN KEY (source_entry_id) REFERENCES entries(id),
  FOREIGN KEY (target_entry_id) REFERENCES entries(id)
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  filename TEXT NOT NULL,
  relative_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  checksum TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

CREATE TABLE IF NOT EXISTS backlinks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  source_entry_id TEXT NOT NULL,
  target_entry_id TEXT NOT NULL,
  link_text TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id),
  FOREIGN KEY (source_entry_id) REFERENCES entries(id),
  FOREIGN KEY (target_entry_id) REFERENCES entries(id)
);

CREATE TABLE IF NOT EXISTS anchors (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL,
  label TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (entry_id) REFERENCES entries(id)
);

CREATE TABLE IF NOT EXISTS timeline_events (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL,
  point_label TEXT DEFAULT '',
  title TEXT NOT NULL,
  sort_value REAL NOT NULL,
  description TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (entry_id) REFERENCES entries(id)
);

CREATE TABLE IF NOT EXISTS timeline_links (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  source_event_id TEXT NOT NULL REFERENCES timeline_events(id) ON DELETE CASCADE,
  target_event_id TEXT NOT NULL REFERENCES timeline_events(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  CHECK (source_event_id <> target_event_id),
  UNIQUE (project_id, source_event_id, target_event_id)
);
CREATE INDEX IF NOT EXISTS idx_timeline_links_target ON timeline_links(target_event_id);

CREATE TABLE IF NOT EXISTS templates (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT DEFAULT '',
  content TEXT DEFAULT '',
  tags TEXT DEFAULT '[]',
  aliases TEXT DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

CREATE TABLE IF NOT EXISTS custom_field_schemas (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  key TEXT NOT NULL,
  label TEXT NOT NULL,
  type TEXT NOT NULL,
  entry_type TEXT,
  required INTEGER DEFAULT 0,
  options TEXT DEFAULT '[]',
  placeholder TEXT DEFAULT '',
  default_value TEXT,
  sort_order INTEGER DEFAULT 0,
  group_label TEXT DEFAULT '',
  is_builtin INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS custom_field_values (
  entry_id TEXT NOT NULL,
  field_id TEXT NOT NULL,
  value_text TEXT DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (entry_id, field_id),
  FOREIGN KEY (entry_id) REFERENCES entries(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_entries_project_slug ON entries(project_id, slug);
CREATE INDEX IF NOT EXISTS idx_entries_project_type ON entries(project_id, type);
CREATE INDEX IF NOT EXISTS idx_entries_project_updated ON entries(project_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_entries_region ON entries(region);
CREATE INDEX IF NOT EXISTS idx_relations_source ON relations(source_entry_id);
CREATE INDEX IF NOT EXISTS idx_relations_target ON relations(target_entry_id);
CREATE INDEX IF NOT EXISTS idx_timeline_entry_sort ON timeline_events(entry_id, sort_value);
CREATE INDEX IF NOT EXISTS idx_cf_schemas_project ON custom_field_schemas(project_id);
CREATE INDEX IF NOT EXISTS idx_cf_values_entry ON custom_field_values(entry_id);
`
