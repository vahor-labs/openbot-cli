import { Database } from "bun:sqlite";

const [agent, mode, limit, answers, thread] = process.argv.slice(2);
const config = process.env.XDG_CONFIG_HOME || process.env.HOME + "/.config";
const data = process.platform === "darwin" ? process.env.HOME + "/Library/Application Support" : config;
const db = new Database(data + "/OpenBot/openbot.db", { readonly: true });
if (mode === "threads") {
  const rows = db.query(`
    SELECT coalesce(legacy_task_id, thread_id) AS threadId, title, archived_at IS NOT NULL AS archived
    FROM projection_agent_threads
    WHERE agent_id = ? AND origin = 'agent' AND routine_id IS NULL AND workflow_id IS NULL
    ORDER BY updated_at DESC
  `).all(agent);
  db.close();
  console.log(JSON.stringify(rows.map(row => ({ ...row, archived: Boolean(row.archived) }))));
  process.exit(0);
}

const messages = db.query(`
  SELECT m.message_id AS id, coalesce(side.legacy_task_id, m.thread_id) AS threadId, m.created_at AS createdAt,
         m.author, m.status, m.item_type AS itemType, json_extract(m.message_json, '$.text') AS text
  FROM projection_thread_messages m JOIN projection_threads t USING (thread_id)
  LEFT JOIN projection_agent_threads side ON side.thread_id = m.thread_id
  WHERE t.agent_id = ?
    AND (? = '' OR coalesce(side.legacy_task_id, m.thread_id) = ?)
    AND m.thread_id NOT IN (SELECT thread_id FROM projection_channel_contexts)
    AND m.author IN ('user', 'assistant', 'agent')
    AND length(trim(json_extract(m.message_json, '$.text'))) > 0
    AND (? = 0 OR (m.author = 'assistant' AND m.status = 'completed'
      AND coalesce(m.item_type, '') NOT IN ('commentary', 'question_prompt', 'plan', 'subagents', 'routine_quiet_answer')))
  ORDER BY m.created_at DESC, m.ordinal DESC, m.message_id DESC
  LIMIT ?
`).all(agent, thread, thread, Number(answers), Number(limit));
db.close();

console.log(JSON.stringify(messages.reverse()));
