CREATE TABLE projection_threads (
  thread_id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL
);

CREATE TABLE projection_channel_contexts (
  thread_id TEXT PRIMARY KEY
);

CREATE TABLE projection_agent_threads (
  thread_id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL,
  legacy_task_id TEXT,
  title TEXT NOT NULL,
  archived_at TEXT,
  origin TEXT NOT NULL,
  routine_id TEXT,
  workflow_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE projection_thread_messages (
  thread_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  author TEXT NOT NULL,
  status TEXT NOT NULL,
  item_type TEXT,
  message_json TEXT NOT NULL,
  ordinal INTEGER NOT NULL,
  PRIMARY KEY (thread_id, message_id)
);
